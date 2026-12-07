function optimizeScratchCode(projectJson) {
  const result = { issuesFound: [], boostSuggestions: [] };

  if (
    !projectJson ||
    typeof projectJson !== "object" ||
    !Array.isArray(projectJson.targets)
  ) {
    return result;
  }

  const targets = projectJson.targets;
  let broadcastCount = 0;
  const sharedCoordinates = new Map();

  const addUnique = (array, message) => {
    if (!array.includes(message)) array.push(message);
  };

  const getInputBlockIds = (inputs, blocks) => {
    const ids = new Set();

    const visit = (value) => {
      if (typeof value === "string") {
        if (Object.prototype.hasOwnProperty.call(blocks, value)) ids.add(value);
      } else if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (value && typeof value === "object") {
        Object.values(value).forEach(visit);
      }
    };

    if (inputs && typeof inputs === "object") visit(inputs);
    return [...ids];
  };

  const getDescendants = (startIds, blocks, followInputs = true) => {
    const visited = new Set();
    const stack = [...startIds];

    while (stack.length) {
      const id = stack.pop();
      if (visited.has(id) || !blocks[id]) continue;
      visited.add(id);

      const block = blocks[id];
      if (typeof block.next === "string" && blocks[block.next]) {
        stack.push(block.next);
      }

      if (followInputs) {
        stack.push(...getInputBlockIds(block.inputs, blocks));
      }
    }

    return visited;
  };

  const numericCoordinate = (input, blocks) => {
    const containsConnectedBlock = (value) => {
      if (typeof value === "string") {
        return Object.prototype.hasOwnProperty.call(blocks, value);
      }
      if (Array.isArray(value)) return value.some(containsConnectedBlock);
      if (value && typeof value === "object") {
        return Object.values(value).some(containsConnectedBlock);
      }
      return false;
    };

    if (containsConnectedBlock(input)) return null;

    if (typeof input === "number") {
      return Number.isFinite(input) ? input : null;
    }
    if (typeof input === "string" && input.trim() !== "") {
      const value = Number(input);
      return Number.isFinite(value) ? value : null;
    }

    const findLiteral = (value) => {
      if (Array.isArray(value)) {
        const literalTypes = new Set([4, 5, 6, 7]);
        if (
          value.length >= 2 &&
          literalTypes.has(value[0]) &&
          (typeof value[1] === "number" || typeof value[1] === "string")
        ) {
          const number = Number(value[1]);
          if (Number.isFinite(number)) return number;
        }

        for (const child of value) {
          const found = findLiteral(child);
          if (found !== null) return found;
        }
      } else if (value && typeof value === "object") {
        for (const child of Object.values(value)) {
          const found = findLiteral(child);
          if (found !== null) return found;
        }
      }
      return null;
    };

    return findLiteral(input);
  };

  targets.forEach((target, targetIndex) => {
    if (
      !target ||
      typeof target !== "object" ||
      !target.blocks ||
      typeof target.blocks !== "object"
    ) {
      return;
    }

    const blocks = target.blocks;
    const targetName =
      typeof target.name === "string" && target.name.trim()
        ? target.name
        : "unnamed target";

    let orphanCount = 0;
    let hasUncappedForever = false;
    let hasGraphicsStall = false;

    Object.values(blocks).forEach((block) => {
      if (!block || typeof block !== "object") return;

      if (
        typeof block.opcode === "string" &&
        block.opcode.startsWith("event_whenbroadcastreceived")
      ) {
        broadcastCount += 1;
      }

      if (
        block.parent === null &&
        typeof block.opcode === "string" &&
        !block.opcode.startsWith("event_when") &&
        block.opcode !== "control_start_as_clone" &&
        block.opcode !== "procedures_definition"
      ) {
        orphanCount += 1;
      }

      if (block.opcode === "control_forever") {
        const inputs = block.inputs;
        const inputsEmpty =
          !inputs ||
          typeof inputs !== "object" ||
          Object.keys(inputs).length === 0;
        const descendants = getDescendants(
          getInputBlockIds(inputs, blocks),
          blocks
        );
        const containsWait = [...descendants].some(
          (id) => blocks[id] && blocks[id].opcode === "control_wait"
        );

        if (inputsEmpty || !containsWait) hasUncappedForever = true;
      }

      const isLoop =
        block.opcode === "control_forever" ||
        block.opcode === "control_repeat" ||
        block.opcode === "control_repeat_until" ||
        block.opcode === "control_while" ||
        block.opcode === "control_for_each";

      if (isLoop) {
        const descendants = getDescendants(
          getInputBlockIds(block.inputs, blocks),
          blocks
        );
        if (
          [...descendants].some((id) =>
            [
              "looks_changeeffectby",
              "looks_setsizeto",
              "looks_nextcostume",
            ].includes(blocks[id] && blocks[id].opcode)
          )
        ) {
          hasGraphicsStall = true;
        }
      }

      if (
        block.opcode === "motion_gotoxy" ||
        block.opcode === "motion_glideto"
      ) {
        const inputs = block.inputs || {};
        const x = numericCoordinate(inputs.X, blocks);
        const y = numericCoordinate(inputs.Y, blocks);

        if (
          x !== null &&
          y !== null &&
          !target.isStage &&
          target.name !== "Stage"
        ) {
          const key = `${x},${y}`;
          if (!sharedCoordinates.has(key)) sharedCoordinates.set(key, new Set());
          sharedCoordinates.get(key).add(targetIndex);
        }
      }

      if (block.opcode === "control_if") {
        const stack = [{
          ids: getInputBlockIds(block.inputs, blocks),
          depth: 1,
          path: new Set(),
        }];

        while (stack.length) {
          const current = stack.pop();

          for (const id of current.ids) {
            if (current.path.has(id) || !blocks[id]) continue;

            const child = blocks[id];
            const depth =
              current.depth + (child.opcode === "control_if" ? 1 : 0);

            if (depth >= 3) {
              addUnique(
                result.issuesFound,
                `Architectural Complexity: Deep conditional nesting stack detected inside ${targetName} logic flow.`
              );
              addUnique(
                result.boostSuggestions,
                "Flatten the execution branch. Restructure nested conditions into unified boolean evaluations using compound and operators, or implement logical gating variables."
              );
              break;
            }

            const path = new Set(current.path);
            path.add(id);
            stack.push({
              ids: getInputBlockIds(child.inputs, blocks),
              depth,
              path,
            });
          }

          if (result.issuesFound.some((message) =>
            message.startsWith("Architectural Complexity:")
          )) {
            break;
          }
        }
      }
    });

    if (hasUncappedForever) {
      addUnique(
        result.issuesFound,
        `Thread Throttling: Uncapped execution loop detected in target ${targetName} causing high CPU consumption.`
      );
      addUnique(
        result.boostSuggestions,
        `Inject a micro-delay block wait 0 secs or yield statement into the thread configuration of ${targetName} to allow frame synchronization and lower host overhead.`
      );
    }

    if (orphanCount > 0) {
      addUnique(
        result.issuesFound,
        `Dead Code Layer: ${orphanCount} orphaned block fragments left unlinked in the ${targetName} workspace.`
      );
      addUnique(
        result.boostSuggestions,
        `Prune unused memory allocations. Purge floating block schemas from ${targetName} to optimize compilation size and layout render passes.`
      );
    }

    if (hasGraphicsStall) {
      addUnique(
        result.issuesFound,
        `Graphics Bus Strain: Redundant frame rendering triggers identified within ${targetName} loop structures.`
      );
      addUnique(
        result.boostSuggestions,
        "Gate rendering actions. Wrap visual modifiers in a structural state-check so assets update only when data transforms, rather than forcing redraws on every tick."
      );
    }
  });

  if (broadcastCount > 12) {
    addUnique(
      result.issuesFound,
      `Event Saturation: Global listener pool exceeds thresholds with ${broadcastCount} concurrent broadcast entrypoints.`
    );
    addUnique(
      result.boostSuggestions,
      "Refactor global message buses. Consolidate overlapping broadcast hooks into unified controller scripts or transition to localized clone-to-clone signal networks."
    );
  }

  if (
    [...sharedCoordinates.values()].some(
      (targetsForPosition) => targetsForPosition.size > 1
    )
  ) {
    addUnique(
      result.issuesFound,
      "Rigid Positioning: Rigid coordinate allocations identified in spatial parameters."
    );
    addUnique(
      result.boostSuggestions,
      "Transition to fluid spatial systems. Replace fixed coordinate vectors with dynamic offsets or relative anchoring arrays."
    );
  }

  return result;
}
