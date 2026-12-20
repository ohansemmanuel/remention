export function fileToDataURI(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const dataURI = reader.result;

      if (typeof dataURI !== 'string') {
        return reject(new Error('reader.result is not a string'));
      }

      return resolve(dataURI);
    };

    reader.onerror = (error) => reject(error);

    reader.readAsDataURL(file);
  });
}
