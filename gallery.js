const controls = document.getElementById("view-controls");
const scene = document.getElementById("scene-image");
const title = document.getElementById("scene-title");
const note = document.getElementById("scene-note");
const expand = document.getElementById("expand-image");
const lightbox = document.getElementById("lightbox");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxImage = document.getElementById("lightbox-image");

function useThumbnail(image) {
  const fallback = image.dataset.fallback;
  if (fallback && image.getAttribute("src") !== fallback) image.src = fallback;
}

for (const image of document.querySelectorAll("img[data-fallback], #lightbox-image")) {
  image.addEventListener("error", () => useThumbnail(image));
  if (image.complete && !image.naturalWidth) useThumbnail(image);
}

controls.addEventListener("click", (event) => {
  const choice = event.target.closest(".stop");
  if (!choice || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  controls.querySelector('[aria-current="true"]').removeAttribute("aria-current");
  choice.setAttribute("aria-current", "true");
  scene.dataset.fallback = choice.querySelector("img").getAttribute("src");
  scene.src = choice.href;
  scene.alt = choice.dataset.alt;
  title.textContent = choice.dataset.title;
  note.textContent = choice.dataset.note;
  expand.href = choice.href;
});

expand.addEventListener("click", (event) => {
  if (!lightbox.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  lightboxTitle.textContent = title.textContent;
  lightboxImage.dataset.fallback = scene.dataset.fallback;
  lightboxImage.src = expand.href;
  lightboxImage.alt = scene.alt;
  lightbox.showModal();
});
