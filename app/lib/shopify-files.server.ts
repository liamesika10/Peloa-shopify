// Uploads a generated image into the merchant's own Shopify Files. We keep no copy.
// Structural shim: matches the SDK's typed GraphQL client without importing its generics.
type Admin = {
  graphql: (
    query: string,
    options?: { variables?: Record<string, any> },
  ) => Promise<Response>;
};

export async function uploadImageToFiles(admin: Admin, bytes: ArrayBuffer, filename: string, alt: string) {
  const staged = await admin.graphql(
    `#graphql
    mutation stagedUpload($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets { url resourceUrl parameters { name value } }
        userErrors { field message }
      }
    }`,
    {
      variables: {
        input: [{ resource: "IMAGE", filename, mimeType: "image/jpeg", httpMethod: "POST", fileSize: String(bytes.byteLength) }],
      },
    },
  );
  const stagedJson = (await staged.json()) as any;
  const target = stagedJson.data?.stagedUploadsCreate?.stagedTargets?.[0];
  if (!target) throw new Error("Shopify did not return an upload target");

  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append("file", new Blob([bytes], { type: "image/jpeg" }), filename);
  const upload = await fetch(target.url, { method: "POST", body: form });
  if (!upload.ok) throw new Error(`Shopify upload failed (${upload.status})`);

  const created = await admin.graphql(
    `#graphql
    mutation createFile($files: [FileCreateInput!]!) {
      fileCreate(files: $files) {
        files { id }
        userErrors { field message }
      }
    }`,
    { variables: { files: [{ originalSource: target.resourceUrl, contentType: "IMAGE", alt }] } },
  );
  const createdJson = (await created.json()) as any;
  const id = createdJson.data?.fileCreate?.files?.[0]?.id;
  if (!id) throw new Error("Shopify did not create the file");
  return id as string;
}
