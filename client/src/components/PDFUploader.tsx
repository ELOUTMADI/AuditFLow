import { useState } from "react";
import type { ReactNode } from "react";
import Uppy from "@uppy/core";
import Dashboard from "@uppy/react/dashboard";
import AwsS3 from "@uppy/aws-s3";
import type { UploadResult } from "@uppy/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

import "@uppy/core/css/style.css";
import "@uppy/dashboard/css/style.css";

interface PDFUploaderProps {
  maxFileSize?: number;
  onGetUploadParameters: (file: any) => Promise<{
    method: "PUT";
    url: string;
    fields?: Record<string, never>;
    headers?: Record<string, string>;
  }>;
  onComplete?: (
    result: UploadResult<Record<string, unknown>, Record<string, unknown>>
  ) => void;
  buttonClassName?: string;
  children: ReactNode;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
  disabled?: boolean;
}

export function PDFUploader({
  maxFileSize = 20971520,
  onGetUploadParameters,
  onComplete,
  buttonClassName,
  children,
  variant = "outline",
  size = "sm",
  disabled = false,
}: PDFUploaderProps) {
  const [showModal, setShowModal] = useState(false);
  const [uppy] = useState(() =>
    new Uppy({
      restrictions: {
        maxNumberOfFiles: 1,
        maxFileSize,
        allowedFileTypes: [".pdf"],
      },
      autoProceed: false,
    })
      .use(AwsS3, {
        shouldUseMultipart: false,
        getUploadParameters: onGetUploadParameters,
      })
      .on("complete", (result) => {
        onComplete?.(result);
        setShowModal(false);
      })
  );

  return (
    <div>
      <Button
        onClick={() => setShowModal(true)}
        className={buttonClassName}
        variant={variant}
        size={size}
        type="button"
        disabled={disabled}
        data-testid="button-upload-pdf"
      >
        {children}
      </Button>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          <Dashboard
            uppy={uppy}
            proudlyDisplayPoweredByUppy={false}
            height={350}
            note="Fichiers PDF uniquement (max 20MB)"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
