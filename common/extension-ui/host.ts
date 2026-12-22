function getEventID(): string {
  return new URLSearchParams(window.location.search).get('eventID') || '';
}

/** Sends a command to the TagSpaces host window. */
export function sendMessageToHost(message: Record<string, unknown>) {
  window.parent.postMessage(
    JSON.stringify({ ...message, eventID: getEventID() }),
    '*'
  );
}
