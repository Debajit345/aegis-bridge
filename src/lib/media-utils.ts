export async function svgToPngFile(svgText: string, filename: string): Promise<File> {
  try {
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("SVG load failed"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 840;
      canvas.height = 520;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unsupported");
      ctx.drawImage(img, 0, 0, 840, 520);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!pngBlob) throw new Error("PNG encode failed");
      return new File([pngBlob], filename, { type: "image/png" });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return new File([svgText], filename.replace(/\.png$/i, ".svg"), {
      type: "image/svg+xml",
    });
  }
}

export function downloadJsonFile(filename: string, obj: Record<string, unknown>): void {
  const blob = new Blob([JSON.stringify(obj, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
