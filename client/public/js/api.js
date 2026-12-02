// Calls to the Java server (OrderApp, http://localhost:8080). The server reads the
// uploaded order PDFs and merges the orders into one PDF per farmer (Incoming 3.3).
// Contacts, master lists and orders are still stored in Firebase by data.js.
//
// Every function throws an Error with a message that can be shown to the user
// when the server cannot be reached or answers with an error.

// Reads a response body as JSON. Returns {} if the body is empty or not JSON,
// so callers can always check data.error.
async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

async function send(path, options, what) {
  let res;
  try {
    res = await fetch(path, options);
  } catch (err) {
    console.error(err);
    throw new Error(`Could not reach the server, so ${what}. Is it running (gradle order)?`);
  }
  return res;
}

async function failure(res, what) {
  const data = await readJson(res);
  if (res.status === 404 && !data.error) {
    return new Error(`The server does not know this request, so ${what}. Start the app with the Java server (gradle order).`);
  }
  return new Error(data.error ? `${what[0].toUpperCase()}${what.slice(1)}: ${data.error}` : `${what} (status ${res.status}).`);
}

/**
 * POST /api/orders/upload: the server reads the filled-in order PDFs.
 * @param {File[]} files   the uploaded PDFs
 * @param {{id: string, versions: object}} masterlist  the cycle's master list id and its PDF versions
 * @returns {Promise<{orders: object[], problems: {fileName: string, error: string}[]}>}
 */
export async function uploadOrderFiles(files, masterlist) {
  const form = new FormData();
  form.append("masterlist", JSON.stringify(masterlist));
  for (const file of files) form.append("files", file, file.name);

  const what = "the files were not read";
  const res = await send("/api/orders/upload", { method: "POST", body: form }, what);
  if (res.status !== 200) throw await failure(res, what);
  return res.json();
}

/**
 * POST /api/merge: the server merges the orders into one list per farmer.
 * @param {{month: number, year: number, orders: object[]}} cycle
 * @returns {Promise<{id: number, farmers: {index: number, farmerName: string, clients: number, fileName: string, url: string}[]}>}
 */
export async function mergeOrders(cycle) {
  const what = "the farmer lists were not created";
  const res = await send("/api/merge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cycle)
  }, what);
  if (res.status !== 201) throw await failure(res, what);
  return res.json();
}

/**
 * GET /api/merge/:id/:index: one merged farmer list as PDF bytes.
 * @param {string} url  the "url" of a farmer from mergeOrders()
 * @returns {Promise<Uint8Array>}
 */
export async function fetchMergedFile(url) {
  const what = "the PDF was not downloaded";
  const res = await send(url, {}, what);
  if (res.status !== 200) throw await failure(res, what);
  return new Uint8Array(await res.arrayBuffer());
}
