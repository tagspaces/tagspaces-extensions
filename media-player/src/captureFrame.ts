/** Waits until the video has a frame to draw. */
function frameAvailable(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Video failed to load'));
    };
    function cleanup() {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
    }
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
  });
}

/** Draws the current frame of the video and returns it as a data URL. */
export async function captureFrame(
  video: HTMLVideoElement,
  format: 'image/png' | 'image/jpeg' = 'image/jpeg',
  quality = 0.92,
): Promise<string> {
  await frameAvailable(video);

  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) throw new Error('The file has no video picture');

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas context not available');
  context.drawImage(video, 0, 0, width, height);
  // throws a SecurityError if the video was loaded without CORS from another origin
  return canvas.toDataURL(format, quality);
}
