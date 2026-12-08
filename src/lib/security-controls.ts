export const MAX_JOB_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

type MimeRule = {
  canonical: string;
  aliases?: readonly string[];
};

const JOB_DOCUMENT_TYPES: Record<string, MimeRule> = {
  pdf: { canonical: "application/pdf" },
  doc: { canonical: "application/msword" },
  docx: { canonical: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  rtf: { canonical: "application/rtf", aliases: ["text/rtf"] },
  txt: { canonical: "text/plain" },
  md: { canonical: "text/markdown", aliases: ["text/plain"] },
  ppt: { canonical: "application/vnd.ms-powerpoint" },
  pptx: { canonical: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  xls: { canonical: "application/vnd.ms-excel" },
  xlsx: { canonical: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  png: { canonical: "image/png" },
  jpg: { canonical: "image/jpeg", aliases: ["image/pjpeg"] },
  jpeg: { canonical: "image/jpeg", aliases: ["image/pjpeg"] },
  webp: { canonical: "image/webp" },
};

const AVATAR_TYPES: Record<string, MimeRule> = {
  png: { canonical: "image/png" },
  jpg: { canonical: "image/jpeg", aliases: ["image/pjpeg"] },
  jpeg: { canonical: "image/jpeg", aliases: ["image/pjpeg"] },
};

export type UploadValidation =
  | { ok: true; extension: string; contentType: string; safeName: string }
  | { ok: false; error: string };

function sanitizeName(name: string, extension: string) {
  const withoutExtension = name.slice(0, -(extension.length + 1));
  const safeBase = withoutExtension.normalize("NFKC").replace(/[^\w-]+/g, "_").replace(/^[_-]+|[_-]+$/g, "");
  return `${(safeBase || "file").slice(0, 100)}.${extension}`;
}

function validateUpload(
  file: { name: string; type: string; size: number },
  maxBytes: number,
  types: Record<string, MimeRule>,
  label: string,
): UploadValidation {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeRule = types[extension];

  if (!mimeRule) return { ok: false, error: `That ${label} file type is not supported.` };
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: "Choose a non-empty file." };
  if (file.size > maxBytes) {
    return { ok: false, error: `That file is larger than ${maxBytes / (1024 * 1024)} MB. Please pick a smaller one.` };
  }

  const actualType = file.type.trim().toLowerCase();
  if (actualType && actualType !== mimeRule.canonical && !mimeRule.aliases?.includes(actualType)) {
    return { ok: false, error: "The file type does not match its extension." };
  }

  return {
    ok: true,
    extension,
    contentType: mimeRule.canonical,
    safeName: sanitizeName(file.name, extension),
  };
}

export function validateJobDocument(file: { name: string; type: string; size: number }) {
  return validateUpload(file, MAX_JOB_DOCUMENT_BYTES, JOB_DOCUMENT_TYPES, "document");
}

export function validateAvatar(file: { name: string; type: string; size: number }) {
  return validateUpload(file, MAX_AVATAR_BYTES, AVATAR_TYPES, "avatar");
}