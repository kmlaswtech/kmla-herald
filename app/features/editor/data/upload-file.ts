/** Longest side of a stored photo: enough for a sharp full-width picture on any screen. */
const longestSide = 2400;

/**
 * Phone photos are several megabytes and carry the place they were taken. Redrawing one makes it
 * small and leaves that behind.
 */
async function preparePicture(file: File) {
  if (file.type === "image/gif") return file;
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error(
      "This picture could not be read. Save it as a JPG or PNG and try again.",
    );
  });
  const scale = Math.min(
    1,
    longestSide / Math.max(picture.width, picture.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas
    .getContext("2d")!
    .drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const draw = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  // Browsers that cannot write WebP answer with a PNG, which is far too big for a photo.
  let blob = await draw("image/webp");
  if (blob?.type !== "image/webp" && file.type !== "image/png") {
    blob = await draw("image/jpeg");
  }
  if (!blob) throw new Error("This picture could not be read.");
  const stem = file.name.replace(/\.[^.]*$/, "") || "photo";
  return new File([blob], `${stem}.${blob.type.replace("image/", "")}`, {
    type: blob.type,
  });
}

/** Uploads a picture or PDF and returns its site address. Progress runs from 0 to 1. */
export async function uploadFile(
  file: File,
  onProgress?: (share: number) => void,
) {
  const ready = file.type.startsWith("image/")
    ? await preparePicture(file)
    : file;
  return new Promise<string>((resolve, reject) => {
    // fetch() cannot report upload progress, and a 50 MB edition needs it.
    const request = new XMLHttpRequest();
    request.open(
      "POST",
      `/editor/upload?name=${encodeURIComponent(ready.name)}`,
    );
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) =>
      onProgress?.(event.loaded / event.total);
    request.onerror = () =>
      reject(new Error("The upload was interrupted. Please try again."));
    request.onload = () => {
      let answer: { address?: string; error?: string } = {};
      try {
        answer = JSON.parse(request.responseText) as typeof answer;
      } catch {
        // An error page instead of an answer.
      }
      if (answer.address) resolve(answer.address);
      else
        reject(
          new Error(answer.error ?? "The upload failed. Please try again."),
        );
    };
    request.send(ready);
  });
}
