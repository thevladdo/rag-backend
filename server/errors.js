// An error the person using the app can act on. Anything else becomes a generic 500.
export class UserError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// fetch() hides the reason for a failed connection in `cause`.
function isUnreachable(error) {
  for (let e = error; e; e = e.cause) {
    if (['ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET', 'UND_ERR_SOCKET'].includes(e.code)) return true;
  }
  return false;
}

/** Runs `call`; if the service behind it is down, says how to start it. */
export async function reach(service, hint, call) {
  try {
    return await call();
  } catch (error) {
    if (isUnreachable(error)) throw new UserError(503, `${service} isn’t answering. ${hint}`);
    throw error;
  }
}
