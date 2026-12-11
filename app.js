(function () {
  "use strict";

  const cfg = Object.assign(
    {
      APPS_SCRIPT_URL: "",
      EVENT_TITLE: "Makan Malam Nostalgia Abadi",
      EVENT_SUBTITLE: "Batch Resurgence • 19 Dec 2026 • Unlimited photos",
      MAX_PHOTOS: 0,
      MAX_IMAGE_DIMENSION: 1920,
      JPEG_QUALITY: 0.85,
    },
    window.DINNER_CAMERA_CONFIG || {}
  );

  function hasPhotoLimit() {
    return Number.isFinite(cfg.MAX_PHOTOS) && cfg.MAX_PHOTOS > 0;
  }

  const FILTERS = [
    {
      id: "original",
      label: "Original",
      css: "none",
      vignette: false,
    },
    {
      id: "nostalgia",
      label: "Nostalgia Film",
      css: "contrast(1.08) saturate(1.15) sepia(0.18) brightness(1.02)",
      vignette: true,
    },
    {
      id: "velvet",
      label: "Velvet Glow",
      css: "contrast(1.1) saturate(1.12) hue-rotate(-6deg) brightness(1.02)",
      vignette: true,
    },
    {
      id: "fade",
      label: "Vintage Fade",
      css: "contrast(0.9) saturate(0.85) sepia(0.14) brightness(1.06)",
      vignette: true,
    },
    {
      id: "bw",
      label: "Classic B&W",
      css: "grayscale(1) contrast(1.18) brightness(1.02)",
      vignette: true,
    },
  ];

  const STORAGE_KEYS = {
    guestId: "batchDinnerCamera_guestId",
    uploadCount: "batchDinnerCamera_uploadCount",
    registration: "batchDinnerCamera_registration",
    thumbs: "batchDinnerCamera_thumbs",
    selectedFilter: "batchDinnerCamera_filter",
  };

  const els = {
    eventTitle: document.getElementById("eventTitle"),
    eventSubtitle: document.getElementById("eventSubtitle"),
    counterPill: document.getElementById("counterPill"),
    counterText: document.getElementById("counterText"),
    remainingText: document.getElementById("remainingText"),
    remainingLabel: document.getElementById("remainingLabel"),
    setupBanner: document.getElementById("setupBanner"),
    toast: document.getElementById("toast"),

    nameScreen: document.getElementById("nameScreen"),
    guestForm: document.getElementById("guestForm"),
    registerBtn: document.getElementById("registerBtn"),
    registrationStatus: document.getElementById("registrationStatus"),
    uploadStatus: document.getElementById("uploadStatus"),
    cameraScreen: document.getElementById("cameraScreen"),
    previewScreen: document.getElementById("previewScreen"),
    limitScreen: document.getElementById("limitScreen"),

    cameraVideo: document.getElementById("cameraVideo"),
    cameraStarting: document.getElementById("cameraStarting"),
    cameraFallback: document.getElementById("cameraFallback"),
    fallbackTitle: document.getElementById("fallbackTitle"),
    fallbackMessage: document.getElementById("fallbackMessage"),
    retryCameraBtn: document.getElementById("retryCameraBtn"),
    flipCameraBtn: document.getElementById("flipCameraBtn"),
    shutterBtn: document.getElementById("shutterBtn"),
    shutterFlash: document.getElementById("shutterFlash"),
    viewfinderVignette: document.getElementById("viewfinderVignette"),
    cameraFilterStrip: document.getElementById("cameraFilterStrip"),
    nativeCameraInput: document.getElementById("nativeCameraInput"),
    nativeCameraInputFallback: document.getElementById("nativeCameraInputFallback"),

    previewImage: document.getElementById("previewImage"),
    guestNameInput: document.getElementById("guestNameInput"),
    retakeBtn: document.getElementById("retakeBtn"),
    uploadBtn: document.getElementById("uploadBtn"),

    uploadedSummary: document.getElementById("uploadedSummary"),
    uploadedList: document.getElementById("uploadedList"),
    captureCanvas: document.getElementById("captureCanvas"),
  };

  let activeStream = null;
  let cameraRequest = 0;
  let facingMode = "environment";
  let pendingDataUrl = "";
  let selectedFilter = "original";
  let guestId = getOrCreateGuestId();
  let guestName = "";
  let pendingPhotoId = "";
  let isUploading = false;
  let toastTimer = null;

  function init() {
    els.eventTitle.textContent = cfg.EVENT_TITLE;
    els.eventSubtitle.textContent = cfg.EVENT_SUBTITLE;

    if (!cfg.APPS_SCRIPT_URL) {
      els.setupBanner.classList.remove("hidden");
    }

    const savedFilter = getStoredString(STORAGE_KEYS.selectedFilter);
    if (FILTERS.some((f) => f.id === savedFilter)) {
      selectedFilter = savedFilter;
    }
    renderFilterStrips();
    applyLiveFilterUI();

    els.guestForm.addEventListener("submit", registerGuest);

    els.shutterBtn.addEventListener("click", captureFromVideo);
    els.flipCameraBtn.addEventListener("click", toggleCameraFacing);
    els.retryCameraBtn.addEventListener("click", startCamera);
    els.retakeBtn.addEventListener("click", handleRetake);
    els.uploadBtn.addEventListener("click", handleUpload);

    els.nativeCameraInput.addEventListener("change", onNativeFileSelected);
    els.nativeCameraInputFallback.addEventListener("change", onNativeFileSelected);

    updateCounterUI();

    const savedRegistration = getStoredString(STORAGE_KEYS.registration);
    if (savedRegistration.startsWith(guestId + ":")) {
      guestName = savedRegistration.slice(guestId.length + 1);
      openCamera();
    }
  }

  async function registerGuest(event) {
    event.preventDefault();
    const name = els.guestNameInput.value.trim();
    if (!name || els.registerBtn.disabled) return;

    els.registerBtn.disabled = true;
    els.registrationStatus.textContent = "Creating your photo folder…";
    try {
      if (!cfg.APPS_SCRIPT_URL) throw new Error("Google Drive is unavailable.");
      const result = await postPhotoWithRetry({ action: "register", guestId, guestName: name });
      if (!result || !result.ok || !result.guestName) {
        throw new Error(result?.message || "Could not create your photo folder.");
      }

      guestName = result.guestName;
      setStoredString(STORAGE_KEYS.registration, guestId + ":" + guestName);
      if (typeof result.count === "number") setUploadCount(result.count);
      openCamera();
    } catch (err) {
      els.registrationStatus.textContent = err.message + " Please try again.";
    } finally {
      els.registerBtn.disabled = false;
    }
  }

  function openCamera() {
    if (hasPhotoLimit() && getUploadCount() >= cfg.MAX_PHOTOS) {
      showLimitScreen();
    } else {
      showScreen("camera");
      startCamera();
    }
  }

  function renderFilterStrips() {
    [els.cameraFilterStrip].forEach((container) => {
      if (!container) return;
      container.innerHTML = "";
      FILTERS.forEach((filter) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "filter-chip" + (filter.id === selectedFilter ? " active" : "");
        btn.textContent = filter.label;
        btn.dataset.filterId = filter.id;
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(filter.id === selectedFilter));
        btn.addEventListener("click", () => selectFilter(filter.id));
        container.appendChild(btn);
      });
    });
  }

  function selectFilter(filterId) {
    if (isUploading) return;
    if (!FILTERS.some((f) => f.id === filterId)) return;

    selectedFilter = filterId;
    setStoredString(STORAGE_KEYS.selectedFilter, filterId);
    updateFilterChipStates();
    applyLiveFilterUI();

  }

  function updateFilterChipStates() {
    [els.cameraFilterStrip].forEach((container) => {
      if (!container) return;
      container.querySelectorAll(".filter-chip").forEach((btn) => {
        const isActive = btn.dataset.filterId === selectedFilter;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-checked", String(isActive));
      });
    });
  }

  function applyLiveFilterUI() {
    const active = getFilterConfig(selectedFilter);
    els.cameraVideo.style.filter = active.css;
    if (els.viewfinderVignette) {
      els.viewfinderVignette.classList.toggle("active", Boolean(active.vignette));
    }
  }

  function getFilterConfig(id) {
    return FILTERS.find((f) => f.id === id) || FILTERS[0];
  }

  function getOrCreateGuestId() {
    let id = getStoredString(STORAGE_KEYS.guestId);
    if (id && /^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      return id;
    }

    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      id = window.crypto.randomUUID().replace(/-/g, "");
    } else {
      id =
        "g_" +
        Date.now().toString(36) +
        "_" +
        Math.random().toString(36).slice(2, 12);
    }
    setStoredString(STORAGE_KEYS.guestId, id);
    return id;
  }

  function getUploadCount() {
    const raw = parseInt(getStoredString(STORAGE_KEYS.uploadCount) || "0", 10);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return hasPhotoLimit() ? Math.min(raw, cfg.MAX_PHOTOS) : raw;
  }

  function setUploadCount(count) {
    const clamped = hasPhotoLimit()
      ? Math.max(0, Math.min(count, cfg.MAX_PHOTOS))
      : Math.max(0, count);
    setStoredString(STORAGE_KEYS.uploadCount, String(clamped));
    updateCounterUI();
  }

  function updateCounterUI() {
    const used = getUploadCount();
    if (!hasPhotoLimit()) {
      els.counterText.textContent = used + (used === 1 ? " photo" : " photos");
      els.remainingText.textContent = "∞";
      if (els.remainingLabel) els.remainingLabel.textContent = "Unlimited";
      els.counterPill.classList.remove("full");
      return;
    }

    const remaining = Math.max(0, cfg.MAX_PHOTOS - used);
    els.counterText.textContent = used + " / " + cfg.MAX_PHOTOS;
    els.remainingText.textContent = String(remaining);
    if (els.remainingLabel) els.remainingLabel.textContent = "Left";
    els.counterPill.classList.toggle("full", remaining === 0);
  }

  function showScreen(name) {
    els.nameScreen.classList.toggle("active", name === "name");
    const reviewing = name === "preview";
    // Keep the live video laid out behind the preview so Safari can reuse its viewfinder surface.
    els.cameraScreen.classList.toggle("active", name === "camera" || reviewing);
    els.cameraScreen.inert = reviewing;
    els.previewScreen.classList.toggle("active", reviewing);
    els.limitScreen.classList.toggle("active", name === "limit");
  }

  async function startCamera() {
    stopCamera();
    const request = cameraRequest;
    els.cameraStarting.classList.remove("hidden");
    els.cameraFallback.classList.add("hidden");
    els.shutterBtn.disabled = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showFallback(
        "Live camera unavailable",
        "Your browser requires an HTTPS link for live camera access, or you can tap Open Phone Camera below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
          aspectRatio: { ideal: 4 / 3 },
        },
        audio: false,
      });

      if (request !== cameraRequest) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      activeStream = stream;
      els.cameraVideo.srcObject = stream;
      els.cameraVideo.classList.toggle("mirrored", facingMode === "user");
      await els.cameraVideo.play();
      // iOS can briefly paint an inset video surface after playback begins.
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      if (request !== cameraRequest) return;
      els.cameraStarting.classList.add("hidden");
      els.shutterBtn.disabled = false;
    } catch (err) {
      if (request !== cameraRequest) return;
      stopCamera();
      const denied =
        err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      showFallback(
        denied ? "Camera permission blocked" : "Could not start camera",
        denied
          ? "Allow camera access in your browser settings and tap Retry, or use your phone's built-in camera below."
          : "Tap Retry Live Camera, or use your phone's built-in camera below."
      );
    }
  }

  function stopCamera() {
    cameraRequest += 1;
    els.cameraStarting.classList.add("hidden");
    if (activeStream) {
      activeStream.getTracks().forEach((track) => track.stop());
      activeStream = null;
    }
    els.cameraVideo.srcObject = null;
  }

  function showFallback(title, message) {
    els.cameraStarting.classList.add("hidden");
    els.fallbackTitle.textContent = title;
    els.fallbackMessage.textContent = message;
    els.cameraFallback.classList.remove("hidden");
    els.shutterBtn.disabled = true;
  }

  function toggleCameraFacing() {
    facingMode = facingMode === "environment" ? "user" : "environment";
    startCamera();
  }

  function triggerShutterFlash() {
    els.shutterFlash.classList.add("active");
    setTimeout(() => {
      els.shutterFlash.classList.remove("active");
    }, 130);
  }

  function captureFromVideo() {
    const video = els.cameraVideo;
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast("Camera is still warming up—try again in a moment.", "error");
      return;
    }

    triggerShutterFlash();

    captureFramedPhoto(video, video.videoWidth, video.videoHeight,
      window.matchMedia("(orientation: landscape)").matches);
  }

  function onNativeFileSelected(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        captureFramedPhoto(img, width, height, width > height);
      } catch (_err) {
        showToast("Could not process that photo. Please try again.", "error");
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showToast("Unable to read selected image.", "error");
    };

    img.src = objectUrl;
  }

  function captureFramedPhoto(source, sourceWidth, sourceHeight, landscape) {
    const horizontalUnits = landscape ? 4 : 3;
    const verticalUnits = landscape ? 3 : 4;
    const cropScale = Math.min(sourceWidth / horizontalUnits, sourceHeight / verticalUnits);
    const cropWidth = horizontalUnits * cropScale;
    const cropHeight = verticalUnits * cropScale;
    const outputScale = Math.max(1, Math.floor(Math.min(cropScale, cfg.MAX_IMAGE_DIMENSION / 4)));
    const width = horizontalUnits * outputScale;
    const height = verticalUnits * outputScale;

    const canvas = els.captureCanvas;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2,
      cropWidth, cropHeight, 0, 0, width, height);

    applyFilterToCanvas(ctx, width, height, selectedFilter);
    els.previewScreen.classList.toggle("landscape-photo", landscape);
    reviewCapture(canvas.toDataURL("image/jpeg", cfg.JPEG_QUALITY));
  }

  function applyFilterToCanvas(ctx, width, height, filterId) {
    if (filterId === "original") return;

    const imageData = ctx.getImageData(0, 0, width, height);
    const d = imageData.data;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      if (filterId === "bw") {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const c = (lum - 128) * 1.18 + 132;
        d[i] = c;
        d[i + 1] = c;
        d[i + 2] = c;
      } else if (filterId === "nostalgia") {
        const avg = (r + g + b) / 3;
        const nr = avg + (r - avg) * 1.15;
        const ng = avg + (g - avg) * 1.15;
        const nb = avg + (b - avg) * 1.15;
        d[i] = (nr - 128) * 1.08 + 138;
        d[i + 1] = (ng - 128) * 1.08 + 131;
        d[i + 2] = (nb - 128) * 1.08 + 114;
      } else if (filterId === "velvet") {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const avg = (r + g + b) / 3;
        const nr = avg + (r - avg) * 1.12;
        const ng = avg + (g - avg) * 1.12;
        const nb = avg + (b - avg) * 1.12;
        d[i] = (nr - 128) * 1.1 + 128 + (1 - lum) * 10 + lum * 8;
        d[i + 1] = (ng - 128) * 1.1 + 128 - (1 - lum) * 4 + lum * 4;
        d[i + 2] = (nb - 128) * 1.1 + 128 + (1 - lum) * 16 - lum * 6;
      } else if (filterId === "fade") {
        const avg = (r + g + b) / 3;
        const nr = avg + (r - avg) * 0.85;
        const ng = avg + (g - avg) * 0.85;
        const nb = avg + (b - avg) * 0.85;
        d[i] = (nr - 128) * 0.9 + 144;
        d[i + 1] = (ng - 128) * 0.9 + 141;
        d[i + 2] = (nb - 128) * 0.9 + 135;
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const filter = getFilterConfig(filterId);
    if (filter.vignette) {
      const cx = width / 2;
      const cy = height / 2;
      const outerR = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(
        1,
        filterId === "velvet" ? "rgba(24, 6, 44, 0.36)" : "rgba(0, 0, 0, 0.28)"
      );
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function reviewCapture(dataUrl) {
    if (pendingDataUrl || !guestName) return;
    pendingDataUrl = dataUrl;
    pendingPhotoId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, "0")).join("");
    els.previewImage.src = dataUrl;
    els.uploadStatus.textContent = "";
    els.uploadBtn.textContent = "Upload Photo";
    showScreen("preview");
    els.retakeBtn.focus();
  }

  function handleRetake() {
    if (isUploading) return;
    pendingPhotoId = "";
    pendingDataUrl = "";
    els.previewImage.removeAttribute("src");
    showScreen("camera");
    if (!activeStream && els.cameraFallback.classList.contains("hidden")) {
      startCamera();
    }
  }

  async function handleUpload() {
    if (isUploading || !pendingDataUrl) return;

    if (hasPhotoLimit() && getUploadCount() >= cfg.MAX_PHOTOS) {
      showLimitScreen();
      return;
    }

    if (!cfg.APPS_SCRIPT_URL) {
      showToast(
        "Google Drive isn't connected yet. Paste your Apps Script URL into config.js.",
        "error"
      );
      return;
    }

    setUploadingState(true);

    try {
      const payload = {
        action: "upload",
        guestId,
        guestName,
        photoId: pendingPhotoId,
        imageBase64: pendingDataUrl,
      };

      const result = await postPhotoWithRetry(payload);

      if (!result || !result.ok) {
        if (result && result.error === "LIMIT_REACHED") {
          setUploadCount(cfg.MAX_PHOTOS);
          showLimitScreen();
          showToast(result.message || "You have reached the 10-photo limit.", "error");
          return;
        }
        throw new Error((result && result.message) || "Upload failed.");
      }

      if (hasPhotoLimit()) saveThumb(pendingDataUrl);
      const nextCount =
        typeof result.count === "number" ? result.count : getUploadCount() + 1;
      setUploadCount(nextCount);

      pendingPhotoId = "";
      pendingDataUrl = "";
      els.previewImage.removeAttribute("src");

      if (hasPhotoLimit() && nextCount >= cfg.MAX_PHOTOS) {
        showLimitScreen();
        showToast(
          cfg.MAX_PHOTOS + "/" + cfg.MAX_PHOTOS + " uploaded! Thanks for sharing your photos.",
          "success"
        );
      } else {
        showScreen("camera");
        showToast(
          hasPhotoLimit()
            ? "Photo uploaded! (" + nextCount + "/" + cfg.MAX_PHOTOS + " used)"
            : "Photo uploaded! (" + nextCount + " total)",
          "success"
        );
      }
    } catch (err) {
      els.uploadStatus.textContent = "Upload failed. " + err.message;
      els.uploadBtn.textContent = "Retry Upload";
    } finally {
      setUploadingState(false);
    }
  }

  async function postPhotoWithRetry(payload) {
    const maxAttempts = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Use text/plain to avoid CORS preflight OPTIONS, which Google Apps Script rejects.
        const response = await fetch(cfg.APPS_SCRIPT_URL, {
          method: "POST",
          signal: AbortSignal.timeout(30000),
          headers: {
            "Content-Type": "text/plain;charset=utf-8",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const retryableHttp = response.status === 429 || response.status >= 500;
          const httpErr = new Error("HTTP " + response.status);
          if (retryableHttp && attempt < maxAttempts) {
            lastError = httpErr;
            await waitJittered(attempt);
            continue;
          }
          throw httpErr;
        }

        const result = await response.json();
        if (result && !result.ok && result.error === "SERVER_ERROR" && attempt < maxAttempts) {
          lastError = new Error(result.message || "Server busy.");
          await waitJittered(attempt);
          continue;
        }
        return result;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await waitJittered(attempt);
          continue;
        }
      }
    }

    throw lastError || new Error("Upload failed.");
  }

  function waitJittered(attempt) {
    const ms = attempt * 700 + Math.round(Math.random() * 800);
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function setUploadingState(uploading) {
    isUploading = uploading;
    els.uploadBtn.disabled = uploading;
    els.retakeBtn.disabled = uploading;
    if (uploading) {
      els.uploadStatus.textContent = "Uploading your photo…";
    }
  }

  function showLimitScreen() {
    stopCamera();
    renderThumbs();
    showScreen("limit");
  }

  function saveThumb(dataUrl) {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const thumbCanvas = document.createElement("canvas");
          const size = 140;
          const { width, height } = fitDimensions(img.width, img.height, size);
          thumbCanvas.width = width;
          thumbCanvas.height = height;
          thumbCanvas.getContext("2d").drawImage(img, 0, 0, width, height);
          const thumbUrl = thumbCanvas.toDataURL("image/jpeg", 0.65);

          const existing = getThumbs();
          existing.push(thumbUrl);
          localStorage.setItem(
            STORAGE_KEYS.thumbs,
            JSON.stringify(existing.slice(-cfg.MAX_PHOTOS))
          );
        } catch (_ignored) {
          // Ignore quota errors on optional thumbnails
        }
      };
      img.src = dataUrl;
    } catch (_ignored) {
      // Ignore
    }
  }

  function getThumbs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.thumbs) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_ignored) {
      return [];
    }
  }

  function renderThumbs() {
    const thumbs = getThumbs();
    if (!thumbs.length) {
      els.uploadedSummary.classList.add("hidden");
      return;
    }

    els.uploadedList.innerHTML = "";
    thumbs.forEach((src, index) => {
      const li = document.createElement("li");
      const img = document.createElement("img");
      img.src = src;
      img.alt = "Uploaded photo " + (index + 1);
      li.appendChild(img);
      els.uploadedList.appendChild(li);
    });
    els.uploadedSummary.classList.remove("hidden");
  }

  function fitDimensions(width, height, maxDim) {
    if (!width || !height) return { width: maxDim, height: maxDim };
    if (width <= maxDim && height <= maxDim) return { width, height };
    const scale = maxDim / Math.max(width, height);
    return {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    };
  }

  function showToast(message, type) {
    if (toastTimer) clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.className = "toast" + (type ? " " + type : "");
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 3600);
  }

  function getStoredString(key) {
    try {
      return localStorage.getItem(key) || "";
    } catch (_ignored) {
      return "";
    }
  }

  function setStoredString(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_ignored) {
      // Ignore storage errors in restricted modes
    }
  }

  init();
})();
