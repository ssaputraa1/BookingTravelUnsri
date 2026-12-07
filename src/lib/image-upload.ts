/**
 * Membaca file gambar dari <input type="file"> dan mengecilkannya secara otomatis
 * menjadi JPEG Data URL (maks. lebar 1000px) agar ringan disimpan & cepat diunggah dari HP.
 */
export async function readImageAsCompressedDataUrl(
  file: File
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File yang dipilih harus berupa gambar (JPG, PNG, WEBP).");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran file asli maksimal 10MB.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  // Jika SVG, langsung kembalikan tanpa rasterisasi canvas
  if (file.type === "image/svg+xml") {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1000;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const compressed = canvas.toDataURL("image/jpeg", 0.8);
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
