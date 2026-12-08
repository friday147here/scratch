(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const ui = {
    file: $("#file-input"), id: $("#project-id"), load: $("#load-project"), notice: $("#notice"), editor: $("#editor"),
    projectName: $("#project-name"), projectMeta: $("#project-meta"), targetList: $("#target-list"), targetHeading: $("#target-heading"),
    form: $("#properties-form"), targetEmpty: $("#target-empty"), visible: $("#visible"), visibleWrap: $("#visible-wrap"),
    assetList: $("#asset-list"), json: $("#json-text"), jsonMessage: $("#json-message"), download: $("#download"),
    suggestions: $("#suggestion-list"), applySuggestions: $("#apply-suggestions"), refreshSuggestions: $("#refresh-suggestions")
  };
  let zip = null;
  let project = null;
  let currentTarget = -1;
  let sourceName = "springflake-project";
  let objectUrls = [];
  let currentSuggestions = [];

  function setNotice(message, isError = false) { ui.notice.textContent = message; ui.notice.classList.toggle("error", isError); }
  function cleanName(value) { return String(value || "springflake-project").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "springflake-project"; }
  function validateProject(value) {
    if (!value || typeof value !== "object" || !Array.isArray(value.targets) || !value.targets.length) throw new Error("This file does not contain a valid Scratch project (targets array is missing).");
  }
  function setProject(nextProject, nextZip, label) {
    validateProject(nextProject); clearUrls(); project = nextProject; zip = nextZip; sourceName = cleanName(label || "springflake-project"); currentTarget = -1;
    ui.editor.classList.add("ready"); ui.projectName.textContent = sourceName;
    ui.projectMeta.textContent = `${project.targets.length} target${project.targets.length === 1 ? "" : "s"} · ${Object.keys(zip.files).filter((name) => !zip.files[name].dir && name !== "project.json").length} asset file(s)`;
    ui.json.value = JSON.stringify(project, null, 2); ui.jsonMessage.textContent = ""; renderTargets(); renderAssets(); renderSuggestions();
    setNotice("Project loaded. Review suggestions, apply any fixes you like, then download your edited .sb3.");
  }
  function clearUrls() { objectUrls.forEach((url) => URL.revokeObjectURL(url)); objectUrls = []; }
  function renderTargets() {
    ui.targetList.replaceChildren();
    project.targets.forEach((target, index) => {
      const button = document.createElement("button"); button.type = "button"; button.className = `target-button${index === currentTarget ? " active" : ""}`;
      button.textContent = `${target.isStage ? "▣ " : "● "}${target.name || (target.isStage ? "Stage" : `Sprite ${index}`)}`; button.title = button.textContent;
      button.addEventListener("click", () => { currentTarget = index; renderTargets(); renderProperties(); }); ui.targetList.append(button);
    });
    if (currentTarget >= project.targets.length) currentTarget = -1; renderProperties();
  }
  function addField(label, key, value, type = "number", step = "any") {
    const wrapper = document.createElement("div"); wrapper.className = "field"; const caption = document.createElement("label"); caption.textContent = label;
    const input = document.createElement("input"); input.type = type; input.value = value == null ? "" : value; if (type === "number") input.step = step;
    input.addEventListener("change", () => {
      const target = project.targets[currentTarget]; if (key === "name") target.name = input.value;
      else { const number = Number(input.value); if (!Number.isFinite(number)) { input.value = target[key] ?? ""; return; } target[key] = number; }
      syncJson(); renderTargets(); renderSuggestions();
    }); wrapper.append(caption, input); ui.form.append(wrapper);
  }
  function renderProperties() {
    ui.form.replaceChildren(); const target = project.targets[currentTarget]; const selected = !!target;
    ui.targetEmpty.classList.toggle("hidden", selected); ui.visibleWrap.classList.toggle("hidden", !selected || !!(target && target.isStage)); ui.form.classList.toggle("hidden", !selected);
    if (!target) { ui.targetHeading.textContent = "Select a sprite"; return; }
    ui.targetHeading.textContent = target.isStage ? "Stage properties" : `${target.name || "Sprite"} properties`; addField("Name", "name", target.name || "", "text");
    if (!target.isStage) {
      addField("X position", "x", target.x); addField("Y position", "y", target.y); addField("Size (%)", "size", target.size); addField("Direction (°)", "direction", target.direction); addField("Volume (%)", "volume", target.volume);
      ui.visible.checked = target.visible !== false; ui.visible.onchange = () => { target.visible = ui.visible.checked; syncJson(); renderSuggestions(); };
    }
  }
  function syncJson() { ui.json.value = JSON.stringify(project, null, 2); ui.jsonMessage.textContent = "Properties updated."; }
  function mediaEntries() {
    const out = []; project.targets.forEach((target, targetIndex) => [["Costume", target.costumes], ["Sound", target.sounds]].forEach(([kind, list]) => {
      if (Array.isArray(list)) list.forEach((media, mediaIndex) => out.push({ target, targetIndex, kind, media, mediaIndex }));
    })); return out;
  }
  async function assetBlob(media) {
    const path = media.md5ext || (media.assetId && media.dataFormat ? `${media.assetId}.${media.dataFormat}` : "");
    if (!path || !zip.files[path]) return null; return zip.file(path).async("blob");
  }
  async function renderAssets() {
    clearUrls(); ui.assetList.replaceChildren(); const entries = mediaEntries();
    if (!entries.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "No costume or sound references found."; ui.assetList.append(empty); return; }
    for (const entry of entries) {
      const card = document.createElement("article"); card.className = "asset"; const preview = document.createElement("div"); preview.className = "asset-preview"; const blob = await assetBlob(entry.media);
      if (blob) {
        const url = URL.createObjectURL(blob); objectUrls.push(url); const fmt = String(entry.media.dataFormat || "").toLowerCase();
        if (["png", "svg", "jpg", "jpeg", "gif", "webp"].includes(fmt) || entry.kind === "Costume") { const image = document.createElement("img"); image.src = url; image.alt = entry.media.name || "Costume preview"; preview.append(image); }
        else { const audio = document.createElement("audio"); audio.controls = true; audio.src = url; preview.append(audio); }
      } else preview.textContent = "Asset unavailable";
      const name = document.createElement("div"); name.className = "asset-name"; name.textContent = entry.media.name || entry.media.md5ext || "Untitled asset";
      const kind = document.createElement("div"); kind.className = "asset-kind"; kind.textContent = `${entry.kind} · ${entry.target.name || "Stage"}`;
      const actions = document.createElement("div"); actions.className = "asset-actions"; const replace = document.createElement("label"); replace.className = "button small-button file-label"; replace.textContent = "Replace";
      const input = document.createElement("input"); input.type = "file"; input.className = "hidden"; input.accept = entry.kind === "Costume" ? "image/*,.svg" : "audio/*,.wav,.mp3";
      input.addEventListener("change", async () => { if (!input.files[0]) return; try { await replaceAsset(entry, input.files[0]); } catch (error) { setNotice(error.message || "Could not replace the asset.", true); } });
      replace.append(input); actions.append(replace); card.append(preview, name, kind, actions); ui.assetList.append(card);
    }
  }
  async function replaceAsset(entry, file) {
    const extension = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const allowed = entry.kind === "Costume" ? ["png", "svg", "jpg", "jpeg", "gif", "webp"] : ["wav", "mp3", "ogg", "m4a"];
    if (!allowed.includes(extension)) throw new Error(`Unsupported ${entry.kind.toLowerCase()} format. Choose ${allowed.join(", ")}.`);
    const assetId = `springflake-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; const md5ext = `${assetId}.${extension}`;
    zip.file(md5ext, file); entry.media.assetId = assetId; entry.media.dataFormat = extension; entry.media.md5ext = md5ext;
    if (file.name) entry.media.name = file.name.replace(/\.[^.]+$/, ""); await writeProjectJson(); syncJson(); await renderAssets();
    setNotice(`Replaced ${entry.kind.toLowerCase()} asset “${entry.media.name}”.`);
  }
  async function writeProjectJson() { zip.file("project.json", JSON.stringify(project)); }
  function renderTabs() {
    document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item === tab));
      document.querySelectorAll(".tab-content").forEach((section) => section.classList.toggle("active", section.id === tab.dataset.tab));
    }));
  }
  async function openLocal(file) {
    if (!window.JSZip) throw new Error("The archive library did not load. Check your connection and refresh."); setNotice(`Opening ${file.name}…`);
    const archive = await JSZip.loadAsync(file); const projectFile = archive.file("project.json");
    if (!projectFile) throw new Error("This archive does not contain project.json and may not be a valid .sb3 file.");
    const parsed = JSON.parse(await projectFile.async("text")); setProject(parsed, archive, file.name.replace(/\.sb3$/i, ""));
  }
  function extractProjectId(input) {
    const value = input.trim(); const match = value.match(/(?:projects\/)?(\d{1,20})(?:\D|$)/);
    if (!match) throw new Error("Enter a Scratch project ID or a URL such as https://scratch.mit.edu/projects/123456789/."); return match[1];
  }
  async function fetchPublicProject(id) {
    const sources = [
      { name: "Scratch", url: `https://projects.scratch.mit.edu/${encodeURIComponent(id)}` },
      { name: "TurboWarp's public project service", url: `https://projects.turbowarp.org/${encodeURIComponent(id)}` }
    ];
    const failures = [];
    for (const source of sources) {
      try {
        const response = await fetch(source.url, { mode: "cors" });
        if (!response.ok) {
          failures.push(`${source.name}: HTTP ${response.status}`);
          if (source.name === "Scratch" && response.status === 403) setNotice("Scratch refused the browser request. Trying the public TurboWarp project service…");
          continue;
        }
        const data = await response.json(); validateProject(data);
        return { data, source: source.name };
      } catch (error) {
        if (error.message && error.message.includes("valid Scratch project")) throw error;
        failures.push(`${source.name}: ${error.message || "network or CORS error"}`);
      }
    }
    throw new Error(`Could not load this public project. ${failures.join("; ")}. You can still download the .sb3 from Scratch and upload it here.`);
  }
  async function loadPublic(input) {
    if (!window.JSZip) throw new Error("The archive library did not load. Check your connection and refresh."); const id = extractProjectId(input); ui.load.disabled = true; ui.load.textContent = "Loading…";
    setNotice(`Fetching public project ${id}…`);
    try {
      const { data, source } = await fetchPublicProject(id); const archive = new JSZip(); const uniqueAssets = new Map();
      mediaEntriesFor(data).forEach(({ media }) => { const path = media.md5ext || (media.assetId && media.dataFormat ? `${media.assetId}.${media.dataFormat}` : ""); if (path) uniqueAssets.set(path, media); });
      await Promise.all([...uniqueAssets.keys()].map(async (path) => {
        const encoded = path.split("/").map(encodeURIComponent).join("/");
        const assetResponse = await fetch(`https://assets.scratch.mit.edu/${encoded}`, { mode: "cors" });
        if (!assetResponse.ok) throw new Error(`Project JSON loaded, but Scratch's asset host returned HTTP ${assetResponse.status} for ${path}. Try uploading the downloaded .sb3 instead.`);
        archive.file(path, await assetResponse.blob());
      }));
      archive.file("project.json", JSON.stringify(data)); setProject(data, archive, `scratch-${id}`);
      if (source !== "Scratch") setNotice("Project loaded through TurboWarp's public project service because Scratch refused the direct browser request. Assets and edits are handled in your browser.");
    } finally { ui.load.disabled = false; ui.load.textContent = "Load project"; }
  }
  function mediaEntriesFor(data) {
    const entries = []; data.targets.forEach((target) => [target.costumes, target.sounds].forEach((list) => Array.isArray(list) && list.forEach((media) => entries.push({ media })))); return entries;
  }
  function makeSuggestions() {
    const suggestions = [];
    project.targets.forEach((target, index) => {
      if (target.isStage) return;
      const label = target.name || `Sprite ${index + 1}`;
      const addFix = (key, title, detail, nextValue) => suggestions.push({ id: `${index}-${key}`, index, key, nextValue, title, detail, label, automatic: true });
      if (typeof target.x === "number" && Math.abs(target.x) > 240) addFix("x", `Bring ${label} onto the stage`, `Its X position is ${target.x}; Scratch's stage spans about −240 to 240. Centering it at the nearest edge keeps it visible.`, Math.sign(target.x) * 240);
      if (typeof target.y === "number" && Math.abs(target.y) > 180) addFix("y", `Bring ${label} onto the stage`, `Its Y position is ${target.y}; the stage spans about −180 to 180. Move it to the nearest visible edge.`, Math.sign(target.y) * 180);
      if (typeof target.size === "number" && (target.size < 1 || target.size > 500)) addFix("size", `Set a usable size for ${label}`, `The current size is ${target.size}%. Set it to a Scratch-friendly range so the sprite can be seen and controlled.`, Math.min(500, Math.max(1, target.size)));
      if (typeof target.direction === "number" && (target.direction < -180 || target.direction > 180)) addFix("direction", `Normalize ${label}'s direction`, `The direction is ${target.direction}°. Bring it into Scratch's standard −180° to 180° range.`, ((target.direction + 180) % 360 + 360) % 360 - 180);
      if (typeof target.volume === "number" && (target.volume < 0 || target.volume > 100)) addFix("volume", `Keep ${label}'s volume in range`, `The volume is ${target.volume}%. Set it between 0 and 100%.`, Math.max(0, Math.min(100, target.volume)));
      if (/^(sprite\s*\d*|costume\s*\d*|untitled)$/i.test(label.trim())) addFix("name", `Give ${label} a memorable name`, "A descriptive sprite name makes scripts easier to understand. This quick fix renames it to Character.", "Character");
    });
    const sprites = project.targets.filter((target) => !target.isStage);
    if (sprites.length > 1) suggestions.push({ id: "idea-roles", title: "Give each sprite a clear role", detail: `There are ${sprites.length} sprites. Try naming them by their role in the story, then keep each sprite's scripts focused on that job.`, automatic: false });
    if (sprites.some((target) => (target.costumes || []).length > 1)) suggestions.push({ id: "idea-costumes", title: "Add a little movement", detail: "Some sprites have multiple costumes. Try switching costumes in a short loop or on a key press to create a simple animation.", automatic: false });
    if (project.targets.some((target) => Array.isArray(target.sounds) && target.sounds.length)) suggestions.push({ id: "idea-sound", title: "Make sound part of the feedback", detail: "This project has sounds already. Try playing a short sound when a player scores, clicks a button, or reaches a new scene.", automatic: false });
    if (!suggestions.length) suggestions.push({ id: "idea-start", title: "Add a welcoming first moment", detail: "Try a green-flag intro: show a title, wait for a click or key press, then start the main action. Small cues help new players know what to do.", automatic: false });
    return suggestions;
  }
  function renderSuggestions() {
    currentSuggestions = makeSuggestions(); ui.suggestions.replaceChildren();
    currentSuggestions.forEach((suggestion) => {
      const card = document.createElement("article"); card.className = "suggestion"; const check = document.createElement("input"); check.type = "checkbox"; check.checked = suggestion.automatic; check.disabled = !suggestion.automatic; check.setAttribute("aria-label", `Select ${suggestion.title}`);
      const content = document.createElement("div"); const title = document.createElement("strong"); title.textContent = suggestion.title; const detail = document.createElement("p"); detail.textContent = suggestion.detail;
      const tag = document.createElement("span"); tag.className = "suggestion-tag"; tag.textContent = suggestion.automatic ? `Quick fix · ${suggestion.label}` : "Creative idea";
      content.append(title, detail, tag); card.append(check, content); ui.suggestions.append(card); suggestion.checkbox = check;
    });
    if (!currentSuggestions.some((item) => item.automatic)) { ui.applySuggestions.disabled = true; ui.applySuggestions.textContent = "No automatic fixes"; }
    else { ui.applySuggestions.disabled = false; ui.applySuggestions.textContent = "Apply selected fixes"; }
  }
  function applySuggestions() {
    const selected = currentSuggestions.filter((item) => item.automatic && item.checkbox.checked);
    if (!selected.length) { setNotice("Select one or more quick fixes first."); return; }
    selected.forEach((item) => { if (project.targets[item.index]) project.targets[item.index][item.key] = item.nextValue; });
    syncJson(); renderTargets(); renderSuggestions();
    setNotice(`Applied ${selected.length} fix${selected.length === 1 ? "" : "es"}. Your project is updated; download the edited .sb3 when you're ready.`);
  }
  async function download() {
    if (!project || !zip) return;
    try {
      await writeProjectJson(); ui.download.disabled = true; ui.download.textContent = "Preparing…";
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 }, mimeType: "application/zip" });
      const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `${cleanName(sourceName)}-springflake.sb3`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice("Your edited .sb3 is ready. Open it in Scratch to check your project.");
    } catch (error) { setNotice(`Could not create the .sb3: ${error.message}`, true); }
    finally { ui.download.disabled = false; ui.download.textContent = "Download edited .sb3"; }
  }
  ui.file.addEventListener("change", async () => {
    const file = ui.file.files && ui.file.files[0]; if (!file) return;
    try { await openLocal(file); } catch (error) { setNotice(error.message || "Could not open this project.", true); } ui.file.value = "";
  });
  ui.load.addEventListener("click", async () => { try { await loadPublic(ui.id.value); } catch (error) { setNotice(error.message || "Could not load the public project.", true); } });
  ui.id.addEventListener("keydown", (event) => { if (event.key === "Enter") ui.load.click(); });
  ui.download.addEventListener("click", download); ui.applySuggestions.addEventListener("click", applySuggestions); ui.refreshSuggestions.addEventListener("click", renderSuggestions);
  $("#apply-json").addEventListener("click", () => {
    try {
      const parsed = JSON.parse(ui.json.value); validateProject(parsed); project = parsed; currentTarget = -1; writeProjectJson(); ui.jsonMessage.textContent = "Valid project JSON applied.";
      renderTargets(); renderAssets(); renderSuggestions(); setNotice("Project JSON applied. Download the updated project when ready.");
    } catch (error) { ui.jsonMessage.textContent = ""; setNotice(`JSON not applied: ${error.message}`, true); }
  });
  renderTabs();
})();
