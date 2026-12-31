const MAX_EDGE_PX = 1024;
const JPEG_QUALITY = 0.8;

/**
 * Makes a camera photo small enough to send on mobile data: longest edge 1,024 px, as JPEG.
 * Drawing it again also drops the location stored in the file.
 */
export async function shrinkPhoto(photo: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(photo);
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't resize photos");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Couldn't save the photo")),
      "image/jpeg",
      JPEG_QUALITY,
    ),
  );
}
