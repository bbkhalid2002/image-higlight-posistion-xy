const imageInput = document.getElementById("imageInput");
const targetImage = document.getElementById("targetImage");
const canvasWrapper = document.getElementById("canvasWrapper");
const selectionBox = document.getElementById("selectionBox");
const crosshair = document.getElementById("crosshair");
const imageMeta = document.getElementById("imageMeta");
const coordsOutput = document.getElementById("coordsOutput");
const htmlOutput = document.getElementById("htmlOutput");
const statusLabel = document.getElementById("status");
const resetButton = document.getElementById("resetSelection");
const copyCoordsButton = document.getElementById("copyCoords");
const copyHtmlButton = document.getElementById("copyHtml");

const coordinateInputs = {
  x1: document.getElementById("x1"),
  y1: document.getElementById("y1"),
  x2: document.getElementById("x2"),
  y2: document.getElementById("y2")
};

let dragState = null;
let currentSelection = null;

imageInput.addEventListener("change", handleImageLoad);
targetImage.addEventListener("pointerdown", startSelection);
window.addEventListener("pointermove", updateSelection);
window.addEventListener("pointerup", finishSelection);
resetButton.addEventListener("click", resetSelection);
copyCoordsButton.addEventListener("click", () => copyText(coordsOutput.value, "Coordinates copied."));
copyHtmlButton.addEventListener("click", () => copyText(htmlOutput.value, "HTML snippet copied."));

function handleImageLoad(event) {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  const objectUrl = URL.createObjectURL(file);
  targetImage.onload = () => {
    canvasWrapper.classList.remove("empty");
    imageMeta.textContent = `Loaded: ${file.name} (${targetImage.naturalWidth} × ${targetImage.naturalHeight})`;
    crosshair.hidden = false;
    resetSelection(false);
    statusLabel.textContent = "Drag on the image to create a rectangle.";
    URL.revokeObjectURL(objectUrl);
  };
  targetImage.src = objectUrl;
}

function startSelection(event) {
  if (!targetImage.src) {
    return;
  }

  event.preventDefault();
  targetImage.setPointerCapture(event.pointerId);

  const point = getClampedImagePoint(event);
  dragState = {
    pointerId: event.pointerId,
    startX: point.x,
    startY: point.y
  };

  currentSelection = {
    x1: point.x,
    y1: point.y,
    x2: point.x,
    y2: point.y
  };

  renderSelection();
}

function updateSelection(event) {
  if (!dragState || event.pointerId !== dragState.pointerId) {
    return;
  }

  const point = getClampedImagePoint(event);
  currentSelection = normalizeRect(dragState.startX, dragState.startY, point.x, point.y);
  renderSelection();
}

function finishSelection(event) {
  if (!dragState || event.pointerId !== dragState.pointerId) {
    return;
  }

  if (targetImage.hasPointerCapture(event.pointerId)) {
    targetImage.releasePointerCapture(event.pointerId);
  }

  const point = getClampedImagePoint(event);
  currentSelection = normalizeRect(dragState.startX, dragState.startY, point.x, point.y);
  dragState = null;
  renderSelection();

  const { x1, y1, x2, y2 } = currentSelection;
  const tooSmall = Math.abs(x2 - x1) < 1 || Math.abs(y2 - y1) < 1;
  if (tooSmall) {
    statusLabel.textContent = "Selection was too small. Drag again.";
    resetSelection(false);
    return;
  }

  updateOutputs();
  statusLabel.textContent = "Selection updated.";
}

function getClampedImagePoint(event) {
  const rect = targetImage.getBoundingClientRect();
  const scaleX = targetImage.naturalWidth / rect.width;
  const scaleY = targetImage.naturalHeight / rect.height;

  const offsetX = clamp(event.clientX - rect.left, 0, rect.width);
  const offsetY = clamp(event.clientY - rect.top, 0, rect.height);

  return {
    x: Math.round(offsetX * scaleX),
    y: Math.round(offsetY * scaleY)
  };
}

function normalizeRect(startX, startY, endX, endY) {
  return {
    x1: Math.min(startX, endX),
    y1: Math.min(startY, endY),
    x2: Math.max(startX, endX),
    y2: Math.max(startY, endY)
  };
}

function renderSelection() {
  if (!currentSelection) {
    selectionBox.hidden = true;
    return;
  }

  const imageRect = targetImage.getBoundingClientRect();
  const wrapperRect = canvasWrapper.getBoundingClientRect();
  const scaleX = imageRect.width / targetImage.naturalWidth;
  const scaleY = imageRect.height / targetImage.naturalHeight;

  const left = imageRect.left - wrapperRect.left + currentSelection.x1 * scaleX + canvasWrapper.scrollLeft;
  const top = imageRect.top - wrapperRect.top + currentSelection.y1 * scaleY + canvasWrapper.scrollTop;
  const width = Math.max((currentSelection.x2 - currentSelection.x1) * scaleX, 1);
  const height = Math.max((currentSelection.y2 - currentSelection.y1) * scaleY, 1);

  selectionBox.hidden = false;
  selectionBox.style.left = `${left}px`;
  selectionBox.style.top = `${top}px`;
  selectionBox.style.width = `${width}px`;
  selectionBox.style.height = `${height}px`;
}

function updateOutputs() {
  const { x1, y1, x2, y2 } = currentSelection;
  coordinateInputs.x1.value = x1;
  coordinateInputs.y1.value = y1;
  coordinateInputs.x2.value = x2;
  coordinateInputs.y2.value = y2;

  const coords = `${x1},${y1},${x2},${y2}`;
  coordsOutput.value = coords;
  htmlOutput.value = `<area shape="rect" coords="${coords}" alt="Selected Area" href="#">`;
}

function resetSelection(clearStatus = true) {
  currentSelection = null;
  selectionBox.hidden = true;
  Object.values(coordinateInputs).forEach((input) => {
    input.value = "";
  });
  coordsOutput.value = "";
  htmlOutput.value = "";
  if (clearStatus) {
    statusLabel.textContent = targetImage.src ? "Selection cleared." : "No selection yet.";
  }
}

async function copyText(text, message) {
  if (!text) {
    statusLabel.textContent = "Nothing to copy yet.";
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    statusLabel.textContent = message;
  } catch (error) {
    statusLabel.textContent = "Clipboard access failed. Copy manually.";
  }
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
