const testRange = "'Feuille 1'!A1:B50";
const spreadsheetIdPattern = /^[A-Za-z0-9_-]{20,150}$/;

function result(status, body) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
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
