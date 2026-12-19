declare module "@vercel/blob/client" {
  export interface PutBlobResult {
    url: string;
    downloadUrl: string;
    pathname: string;
    contentType: string;
    contentDisposition: string;
  }

  export interface GenerateClientTokenOptions {
    token?: string;
    pathname: string;
    onUploadCompleted?: {
      callbackUrl: string;
      tokenPayload?: string | null;
    };
    maximumSizeInBytes?: number;
    allowedContentTypes?: string[];
    validUntil?: number;
    addRandomSuffix?: boolean;
    allowOverwrite?: boolean;
    cacheControlMaxAge?: number;
    ifMatch?: string;
  }

  export interface ClientPutCommandOptions {
    access: "public" | "private";
    token: string;
    contentType?: string;
    multipart?: boolean;
    abortSignal?: AbortSignal;
    onUploadProgress?: (event: {
      loaded: number;
      total: number;
      percentage: number;
    }) => void;
  }

  export function generateClientTokenFromReadWriteToken(
    options: GenerateClientTokenOptions
  ): Promise<string>;

  export function put(
    pathname: string,
    body: string | Blob | File | ArrayBuffer | ReadableStream<Uint8Array>,
    options: ClientPutCommandOptions
  ): Promise<PutBlobResult>;
}

