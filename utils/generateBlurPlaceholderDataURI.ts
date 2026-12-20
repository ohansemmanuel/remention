export const generateBlurPlaceholderDataURI = async (
  img: string | HTMLImageElement,
  factor: number = 5
) => {
  // Create a canvas element
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas context not supported.');
  }

  const getImg = async () => {
    if (typeof img === 'string') {
      const tempImg = new Image();
      tempImg.src = img;
      tempImg.setAttribute('crossorigin', 'anonymous');

      // Wait for the image to load
      await new Promise((resolve, reject) => {
        tempImg.onload = resolve;
        tempImg.onerror = reject;
      });

      return tempImg;
    }

    return img;
  };

  const inputImage = await getImg();

  // Set canvas dimensions
  canvas.width = inputImage.width;
  canvas.height = inputImage.height;

  // Draw the input image onto the canvas
  ctx.drawImage(inputImage, 0, 0);

  // Create a temporary canvas for resizing
  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');

  if (!tempCtx) {
    // 'Canvas context not supported.
    return undefined;
  }

  // Resize the image on the temporary canvas
  tempCanvas.width = Math.min(factor, canvas.width);
  tempCanvas.height = Math.min(factor, canvas.height);
  tempCtx.drawImage(
    canvas,
    0,
    0,
    canvas.width,
    canvas.height,
    0,
    0,
    tempCanvas.width,
    tempCanvas.height
  );

  // Blur the resized image
  // tempCtx.filter = 'blur(10px)'; // Adjust the blur level as needed

  // Draw the blurred image onto the main canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    tempCanvas,
    0,
    0,
    tempCanvas.width,
    tempCanvas.height,
    0,
    0,
    canvas.width,
    canvas.height
  );

  // Convert the canvas content to a base64-encoded DATA URI
  const dataURI = canvas.toDataURL('image/jpeg'); // Adjust the format as needed

  return dataURI;
};
