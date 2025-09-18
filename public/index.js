// DOM Elements
const dropArea = document.getElementById("drop-area");
const fileInput = document.getElementById("file-input");
const videoPreview = document.getElementById("video-preview");
const videoPlayer = document.getElementById("video-player");
const controls = document.getElementById("controls");
const startTimeInput = document.getElementById("start-time");
const endTimeInput = document.getElementById("end-time");
const addSceneBtn = document.getElementById("add-scene-btn");
const sceneList = document.getElementById("scene-list");
const scenesContainer = document.getElementById("scenes-container");
const convertBtn = document.getElementById("convert-btn");
const progressContainer = document.getElementById("progress-container");
const progressBar = document.getElementById("progress");
const statusText = document.getElementById("status");
const errorMessage = document.getElementById("error-message");
const gallery = document.getElementById("gallery");

// FFmpeg options
const fpsInput = document.getElementById("fps");
const scaleInput = document.getElementById("scale");
const qualityInput = document.getElementById("quality");

let videoFile = null;
let videoDuration = 0;
let scenes = [];
let ffmpeg = null;

// Initialize FFmpeg
const { createFFmpeg, fetchFile } = FFmpeg;

// Event Listeners
dropArea.addEventListener("click", () => fileInput.click());
dropArea.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropArea.classList.add("highlight");
});
dropArea.addEventListener("dragleave", () => {
  dropArea.classList.remove("highlight");
});
dropArea.addEventListener("drop", (e) => {
  e.preventDefault();
  dropArea.classList.remove("highlight");

  if (e.dataTransfer.files.length) {
    handleFile(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener("change", () => {
  if (fileInput.files.length) {
    handleFile(fileInput.files[0]);
  }
});

videoPlayer.addEventListener("loadedmetadata", () => {
  videoDuration = videoPlayer.duration;
  endTimeInput.setAttribute("max", videoDuration);
  endTimeInput.value = Math.min(5, videoDuration);
});

addSceneBtn.addEventListener("click", addScene);
convertBtn.addEventListener("click", convertAllScenes);

// Functions
function handleFile(file) {
  if (!file.type.startsWith("video/")) {
    showError("Please select a video file.");
    return;
  }

  hideError();
  videoFile = file;

  // Create a URL for the video and set it as the source
  const videoURL = URL.createObjectURL(file);
  videoPlayer.src = videoURL;
  videoPreview.style.display = "block";
  controls.style.display = "block";

  // Load FFmpeg when a file is selected
  loadFFmpeg();
}

async function loadFFmpeg() {
  statusText.textContent = "Loading FFmpeg...";
  progressContainer.style.display = "block";

  try {
    ffmpeg = createFFmpeg({
      log: true,
      progress: ({ ratio }) => {
        const progress = Math.round(ratio * 100);
        progressBar.style.width = `${progress}%`;
        statusText.textContent = `Loading: ${progress}%`;
      },
    });

    await ffmpeg.load();
    progressContainer.style.display = "none";
  } catch (error) {
    showError("Failed to load FFmpeg: " + error.message);
  }
}

function addScene() {
  const startTime = parseFloat(startTimeInput.value);
  let endTime = parseFloat(endTimeInput.value);

  // Validate inputs
  if (isNaN(startTime) || isNaN(endTime)) {
    showError("Please enter valid start and end times.");
    return;
  }

  if (startTime >= endTime) {
    showError("End time must be after start time.");
    return;
  }

  if (endTime > videoDuration) {
    endTime = videoDuration;
    endTimeInput.value = endTime;
  }

  // Add scene to the list
  const sceneId = Date.now();
  scenes.push({
    id: sceneId,
    startTime,
    endTime,
    duration: endTime - startTime,
  });

  // Update UI
  updateSceneList();

  // Clear inputs for next scene
  startTimeInput.value = endTime;
  endTimeInput.value = Math.min(endTime + 5, videoDuration);

  // Show scene list if it's the first scene
  if (scenes.length === 1) {
    sceneList.style.display = "block";
  }
}

function updateSceneList() {
  scenesContainer.innerHTML = "";

  scenes.forEach((scene, index) => {
    const sceneElement = document.createElement("div");
    sceneElement.className = "scene-item";
    sceneElement.innerHTML = `
                    <div class="scene-info">
                        <strong>Scene ${index + 1}:</strong> 
                        ${formatTime(scene.startTime)} to ${formatTime(
      scene.endTime
    )} 
                        (${scene.duration.toFixed(1)}s)
                    </div>
                    <div class="scene-actions">
                        <button class="btn-danger" onclick="removeScene(${
                          scene.id
                        })">Remove</button>
                    </div>
                `;
    scenesContainer.appendChild(sceneElement);
  });
}

function removeScene(sceneId) {
  scenes = scenes.filter((scene) => scene.id !== sceneId);
  updateSceneList();

  // Hide scene list if no scenes left
  if (scenes.length === 0) {
    sceneList.style.display = "none";
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1);
  return `${mins}:${secs.padStart(4, "0")}`;
}
async function convertAllScenes() {
  if (!ffmpeg) {
    showError("FFmpeg is not loaded yet. Please wait.");
    return;
  }

  if (scenes.length === 0) {
    showError("Please add at least one scene to convert.");
    return;
  }

  // Get conversion settings
  const fps = parseInt(fpsInput.value) || 10;
  const scale = parseInt(scaleInput.value) || 320;
  const quality = qualityInput.value;

  // Show progress
  progressContainer.style.display = "block";
  progressBar.style.width = "0%";
  statusText.textContent = "Converting...";
  convertBtn.disabled = true;

  // Clear previous results
  gallery.innerHTML = "";

  try {
    // Write the video file to FFmpeg file system
    ffmpeg.FS("writeFile", "input.mp4", await fetchFile(videoFile));

    // Convert each scene to individual GIFs first
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      statusText.textContent = `Converting scene ${i + 1} of ${
        scenes.length
      }...`;

      // Determine quality settings
      let qualitySettings = "";
      switch (quality) {
        case "low":
          qualitySettings = "fps=5,scale=240:-1:flags=lanczos";
          break;
        case "high":
          qualitySettings = "fps=15,scale=480:-1:flags=lanczos";
          break;
        default: // medium
          qualitySettings = `fps=${fps},scale=${scale}:-1:flags=lanczos`;
      }

      // Run FFmpeg command to convert video segment to GIF
      await ffmpeg.run(
        "-i",
        "input.mp4",
        "-ss",
        scene.startTime.toString(),
        "-t",
        scene.duration.toString(),
        "-vf",
        `${qualitySettings},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
        "-loop",
        "0",
        `scene${i}.gif`
      );

      // Update progress
      progressBar.style.width = `${((i + 1) / scenes.length) * 100}%`;
    }

    // Now combine all scene GIFs into one
    statusText.textContent = "Combining scenes...";

    // Create a text file with the list of GIFs to concatenate
    let concatList = "";
    for (let i = 0; i < scenes.length; i++) {
      concatList += `file 'scene${i}.gif'\n`;
    }
    ffmpeg.FS("writeFile", "concat.txt", new TextEncoder().encode(concatList));

    // Use the concat demuxer to combine all GIFs
    await ffmpeg.run(
      "-f",
      "concat",
      "-i",
      "concat.txt",
      "-c",
      "copy",
      "output.gif"
    );

    // Read the final combined GIF
    const data = ffmpeg.FS("readFile", "output.gif");
    const gifUrl = URL.createObjectURL(
      new Blob([data.buffer], { type: "image/gif" })
    );

    // Add to gallery
    addToGallery(gifUrl, scenes);

    statusText.textContent = "Conversion complete!";
  } catch (error) {
    showError("Conversion failed: " + error.message);
  } finally {
    convertBtn.disabled = false;
  }
}

function addToGallery(gifUrl, scenes) {
  const galleryItem = document.createElement("div");
  galleryItem.className = "gallery-item";

  // Create scene list text
  let sceneListText = "";
  scenes.forEach((scene, index) => {
    sceneListText += `Scene ${index + 1}: ${formatTime(
      scene.startTime
    )} - ${formatTime(scene.endTime)}\n`;
  });

  galleryItem.innerHTML = `
        <img src="${gifUrl}" alt="Combined GIF">
        <p>Combined GIF (${scenes.length} scenes)</p>
        <p class="scene-list">${sceneListText}</p>
        <a href="${gifUrl}" download="combined_scenes.gif">
            <button class="btn-primary">Download Combined GIF</button>
        </a>
    `;
  gallery.appendChild(galleryItem);
}
function showError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = "block";
}

function hideError() {
  errorMessage.style.display = "none";
}

// Make removeScene function available globally for the onclick handler
window.removeScene = removeScene;
