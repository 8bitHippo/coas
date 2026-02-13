const ALLOWED_STATES = new Set(["MA", "TX", "FL"]);
const PDF_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/acrobat",
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(renderPage(), {
        headers: {
          "content-type": "text/html;charset=UTF-8",
        },
      });
    }

    if (request.method === "POST" && url.pathname === "/upload") {
      return handleUpload(request, env);
    }

    return new Response("Not found", { status: 404 });
  },
};

async function handleUpload(request, env) {
  const formData = await request.formData();
  const selectedState = formData.get("state");

  if (typeof selectedState !== "string" || !ALLOWED_STATES.has(selectedState)) {
    return jsonResponse({
      ok: false,
      message: "Please select one of: MA, TX, or FL.",
    }, 400);
  }

  const uploadedFiles = formData.getAll("results").filter((file) => file instanceof File);

  if (uploadedFiles.length === 0) {
    return jsonResponse({
      ok: false,
      message: "Please upload at least one PDF file.",
    }, 400);
  }

  const invalidFile = uploadedFiles.find((file) => !isPdf(file));
  if (invalidFile) {
    return jsonResponse({
      ok: false,
      message: `Only PDF files are supported. Invalid file: ${invalidFile.name}`,
    }, 400);
  }

  const publicBaseUrl = env.PUBLIC_BASE_URL;
  if (!publicBaseUrl) {
    return jsonResponse({
      ok: false,
      message: "Server misconfiguration: PUBLIC_BASE_URL is not set.",
    }, 500);
  }

  const uploads = await Promise.all(
    uploadedFiles.map(async (file) => {
      const safeFileName = file.name.replace(/\s+/g, "-");
      const key = `${selectedState}/${crypto.randomUUID()}-${safeFileName}`;
      const putResult = await env.TEST_RESULTS_BUCKET.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: "application/pdf" },
      });

      const publicUrl = `${publicBaseUrl.replace(/\/$/, "")}/${key}`;
      return {
        key,
        etag: putResult?.etag ?? null,
        publicUrl,
      };
    }),
  );

  return jsonResponse({
    ok: true,
    state: selectedState,
    uploaded: uploads,
  });
}

function isPdf(file) {
  if (PDF_MIME_TYPES.has(file.type)) {
    return true;
  }

  return file.name.toLowerCase().endsWith(".pdf");
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json;charset=UTF-8",
    },
  });
}

function renderPage() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Test Results Uploader</title>
    <style>
      :root {
        color-scheme: light;
        font-family: Inter, system-ui, sans-serif;
      }
      body {
        max-width: 42rem;
        margin: 2rem auto;
        padding: 0 1rem;
      }
      form {
        display: grid;
        gap: 1rem;
        padding: 1rem;
        border: 1px solid #ddd;
        border-radius: 0.75rem;
      }
      label {
        font-weight: 600;
        display: grid;
        gap: 0.5rem;
      }
      button {
        width: fit-content;
        background: #0f62fe;
        color: white;
        border: 0;
        border-radius: 0.5rem;
        padding: 0.5rem 1rem;
        cursor: pointer;
      }
      #response {
        margin-top: 1rem;
        padding: 1rem;
        border-radius: 0.75rem;
        background: #f7f7f9;
        border: 1px solid #e5e7eb;
        white-space: pre-wrap;
        word-break: break-word;
      }
    </style>
  </head>
  <body>
    <h1>Upload Test Results (PDF)</h1>
    <form id="upload-form">
      <label>
        Test Result PDF(s)
        <input type="file" name="results" accept="application/pdf,.pdf" multiple required />
      </label>

      <label>
        State
        <select name="state" required>
          <option value="" selected disabled>Select a state</option>
          <option value="MA">MA</option>
          <option value="TX">TX</option>
          <option value="FL">FL</option>
        </select>
      </label>

      <button type="submit">Submit</button>
    </form>

    <pre id="response">Submit the form to see uploaded public URL(s).</pre>

    <script>
      const form = document.getElementById("upload-form");
      const responseEl = document.getElementById("response");

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        responseEl.textContent = "Uploading...";

        try {
          const formData = new FormData(form);
          const response = await fetch("/upload", {
            method: "POST",
            body: formData,
          });

          const data = await response.json();
          responseEl.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
          responseEl.textContent = `Upload failed: ${error.message}`;
        }
      });
    </script>
  </body>
</html>`;
}
