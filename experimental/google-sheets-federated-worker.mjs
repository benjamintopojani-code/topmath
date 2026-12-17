const testRange = "'Feuille 1'!A1:B50";
const writeTab = "TOPMATH_TEST_ECRITURE";
const writeSheetId = 1742113389;
const writeRow = ["TOPMATH_TEST_WRITE", "Classe fictive"];
const spreadsheetIdPattern = /^[A-Za-z0-9_-]{20,150}$/;

function result(status, body) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Creates a new tab and its first row atomically. An existing tab is never overwritten.
async function verifyWrite(google, spreadsheetId) {
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheetId;
  const range = encodeURIComponent("'" + writeTab + "'!A1:B1");
  const readBack = () => google.fetch(base + "/values/" + range, { redirect: "manual" });
  async function checkRow(response) {
    const row = (await response.json()).values?.[0];
    const verified = row?.[0] === writeRow[0] && row?.[1] === writeRow[1];
    return verified
      ? result(200, { ok: true, writeVerified: true })
      : result(409, { ok: false, code: "unexpected_write_test_row" });
  }

  const existing = await readBack();
  if (existing.ok) return checkRow(existing);
  if (existing.status !== 400) {
    return result(502, { ok: false, code: "write_test_read_failed", upstreamStatus: existing.status });
  }

  const write = await google.fetch(base + ":batchUpdate", {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [
        { addSheet: { properties: { title: writeTab, sheetId: writeSheetId } } },
        { updateCells: {
          start: { sheetId: writeSheetId, rowIndex: 0, columnIndex: 0 },
          rows: [{ values: writeRow.map(stringValue => ({ userEnteredValue: { stringValue } })) }],
          fields: "userEnteredValue",
        } },
      ],
    }),
  });
  // A concurrent invocation may have created the same test tab first.
  if (!write.ok && write.status !== 400) {
    return result(502, { ok: false, code: "write_test_create_failed", upstreamStatus: write.status });
  }

  const read = await readBack();
  return read.ok
    ? checkRow(read)
    : result(502, { ok: false, code: "write_test_verification_failed", upstreamStatus: read.status });
}

// Deploy as a private Worker with no routes, workers.dev or preview URLs.
// Bind GOOGLE_SHEETS to the federated service account for the test spreadsheet.
const worker = {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/check" || request.method !== "GET") {
      return result(404, { ok: false });
    }

    const { GOOGLE_SHEETS: google, TEST_SPREADSHEET_ID: spreadsheetId } = env;
    if (typeof google?.fetch !== "function" || !spreadsheetIdPattern.test(spreadsheetId ?? "")) {
      return result(503, { ok: false, code: "missing_test_configuration" });
    }

    const url = new URL(
      "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheetId + "/values/" +
      encodeURIComponent(testRange),
    );

    let stage = "federated_fetch";
    try {
      const response = await google.fetch(url.href, { redirect: "manual" });
      if (!response.ok) {
        return result(502, { ok: false, code: "sheets_request_failed", upstreamStatus: response.status });
      }
      stage = "sheets_response";
      const { values } = await response.json();
      const [header, ...rows] = Array.isArray(values) ? values : [];
      if (header?.[0] !== "ID_CLASSE" || header?.[1] !== "NOM_CLASSE") {
        return result(502, { ok: false, code: "unexpected_test_columns" });
      }
      const found = rows.some(row => row?.[0] === "TEST001" && typeof row[1] === "string" && row[1].trim());
      if (found && env.TEST_MODE === "write") {
        stage = "sheets_write_verification";
        return await verifyWrite(google, spreadsheetId);
      }
      return found
        ? result(200, { ok: true, testRowFound: true })
        : result(404, { ok: false, code: "test_row_missing" });
    } catch (error) {
      const knownCodes = /^(gcp_(?:identity_provider_invalid|exchange_denied|impersonation_denied|delegation_denied|unavailable|host_not_allowed))\b/;
      const message = error instanceof Error ? error.message : "";
      const code = message.match(knownCodes)?.[1] ??
        (/^authorization_error\b/.test(message) ? "authorization_error" : undefined);
      return result(502, {
        ok: false,
        stage,
        code: code ?? (error instanceof TypeError ? "sheets_binding_type_error" : "sheets_connection_failed"),
      });
    }
  },
  async scheduled(event, env) {
    const expires = Date.parse(env.TEST_UNTIL ?? "");
    if (!Number.isFinite(expires) || event.scheduledTime >= expires || Date.now() >= expires) {
      return;
    }
    const response = await worker.fetch(new Request("https://internal/check"), env);
    const status = await response.json();
    console.log("TOPMATH_SHEETS_CHECK", JSON.stringify({ status: response.status, ...status }));
  },
};

export default worker;
