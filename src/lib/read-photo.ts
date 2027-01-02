// Подготовка файла с телефона к распознаванию (только в браузере).
function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// PDF отправляем как есть. null — файл больше 2,8 МБ.
export async function pdfToDataUrl(file: File): Promise<string | null> {
  return file.size <= 2_800_000 ? readAsDataUrl(file) : null;
}

// Фото уменьшаем до 2000 px по длинной стороне: мелкий текст бланка или этикетки должен остаться читаемым.
export async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
