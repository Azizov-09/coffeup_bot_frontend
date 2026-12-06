import { useEffect, useId, useState } from 'react';
import { FileText, ImagePlus, Lock } from 'lucide-react';
import { privateReceipt, validateImage } from '../lib/files';
import { errorMessage } from '../lib/http';
import { Field, Skeleton } from './ui';

export function ImagePreview({
  src,
  alt,
  className = 'preview-thumb',
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div className={`${className} preview-placeholder`} aria-label={alt}>
        <ImagePlus size={20} />
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailedSrc(src)} />;
}

export function ImageUpload({
  label = 'Rasm',
  hint = "JPG, PNG yoki WebP. Eng ko'pi 5 MB.",
  initialPreview = null,
  disabled = false,
  onChange,
}: {
  label?: string;
  hint?: string;
  initialPreview?: string | null;
  disabled?: boolean;
  onChange: (file: File | null) => void;
}) {
  const inputId = useId();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const preview = objectUrl ?? initialPreview;
  const previewUnavailable = !!preview && failedPreview === preview;

  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint}>
      <label className="upload-area" htmlFor={inputId}>
        {preview && !previewUnavailable ? (
          <img
            src={preview}
            alt="Tanlangan rasm"
            onError={() => setFailedPreview(preview)}
          />
        ) : (
          <>
            <ImagePlus size={27} />
            <span>
              {previewUnavailable
                ? 'Serverda rasm topilmadi — yangi rasm tanlang'
                : 'Rasm tanlash'}
            </span>
          </>
        )}
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={event => {
            const file = event.target.files?.[0];
            if (!file) return;
            const failure = validateImage(file);
            setError(failure ?? undefined);
            if (failure) {
              event.target.value = '';
              onChange(null);
              setObjectUrl(null);
              return;
            }
            setObjectUrl(URL.createObjectURL(file));
            onChange(file);
          }}
        />
      </label>
    </Field>
  );
}

export function ReceiptPreview({ path }: { path: string | null | undefined }) {
  const [media, setMedia] = useState<{ url: string; type: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let url: string | undefined;
    privateReceipt(path, controller.signal)
      .then(blob => {
        if (!controller.signal.aborted) {
          url = URL.createObjectURL(blob);
          setMedia({ url, type: blob.type });
          setError(null);
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(failure));
        }
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  if (!path) {
    return (
      <div className="notice">
        <Lock size={18} />
        <span>Chek fayli yuklanmagan.</span>
      </div>
    );
  }
  if (error) {
    return (
      <p role="alert" className="form-error">
        {error}
      </p>
    );
  }
  if (!media) {
    return <Skeleton rows={2} />;
  }
  return media.type === 'application/pdf' ? (
    <a
      className="button button-secondary"
      href={media.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <FileText size={18} />
      PDF chekni ochish
    </a>
  ) : (
    <img className="receipt-image" src={media.url} alt="To'lov cheki" />
  );
}
