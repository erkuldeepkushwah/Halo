// Keep the photo small enough for the player's private Realtime Database record.
export async function profileImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || !file.size || file.size > 3 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG or WebP image up to 3 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(256, side);
    const ctx = canvas.getContext('2d');
    if (!ctx || !side) throw new Error();
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2,
      side, side, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/webp', 0.82);
    if (data.startsWith('data:image/webp;') && data.length <= 100000) return data;
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch {
    throw new Error('Could not open this photo. Please choose another image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
