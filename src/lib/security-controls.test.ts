import { describe, expect, test } from "bun:test";
import { MAX_AVATAR_BYTES, MAX_JOB_DOCUMENT_BYTES, validateAvatar, validateJobDocument } from "./security-controls";

describe("job document upload controls", () => {
  test("accepts a supported PDF at the 10 MB storage limit", () => {
    expect(validateJobDocument({ name: "resume.pdf", type: "application/pdf", size: MAX_JOB_DOCUMENT_BYTES })).toEqual({
      ok: true,
      extension: "pdf",
      contentType: "application/pdf",
      safeName: "resume.pdf",
    });
  });

  test("rejects files larger than 10 MB", () => {
    expect(validateJobDocument({ name: "resume.pdf", type: "application/pdf", size: MAX_JOB_DOCUMENT_BYTES + 1 }).ok).toBe(false);
  });

  test("rejects unsupported active formats and mismatched MIME types", () => {
    expect(validateJobDocument({ name: "resume.svg", type: "image/svg+xml", size: 100 }).ok).toBe(false);
    expect(validateJobDocument({ name: "resume.pdf", type: "text/html", size: 100 }).ok).toBe(false);
  });

  test("uses a bounded safe filename for storage paths", () => {
    const result = validateJobDocument({ name: "../private\\resume final.pdf", type: "application/pdf", size: 100 });
    expect(result.ok && result.safeName).toBe("private_resume_final.pdf");
  });
});

describe("avatar upload controls", () => {
  test("accepts PNG and JPEG but rejects formats outside the displayed policy", () => {
    expect(validateAvatar({ name: "profile.png", type: "image/png", size: 100 }).ok).toBe(true);
    expect(validateAvatar({ name: "profile.svg", type: "image/svg+xml", size: 100 }).ok).toBe(false);
  });

  test("caps avatars at 5 MB", () => {
    expect(validateAvatar({ name: "profile.jpg", type: "image/jpeg", size: MAX_AVATAR_BYTES }).ok).toBe(true);
    expect(validateAvatar({ name: "profile.jpg", type: "image/jpeg", size: MAX_AVATAR_BYTES + 1 }).ok).toBe(false);
  });
});