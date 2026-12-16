
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import { vendorApi } from "../../api/vendorApi";

type KycType = "aadhar" | "passport" | "driving_license";

interface User {
  id: string | number;
}

interface VendorApplication {
  id?: string | number;
  status?: string;
  rejection_reason?: string;
  vendor_status?: string;
  business_name?: string;
  gst_number?: string;
  pan_number?: string;
  vendor?: {
    status?: string;
  };
  data?: {
    status?: string;
    vendor_status?: string;
    vendor?: {
      status?: string;
    };
  };
}

interface VendorKycDocument {
  id: string | number;
  type: KycType;
  status: string;
  rejection_reason?: string;
  documentNumber?: string;
  doc_number?: string;
}

interface Props {
  open: boolean;
  currentUser?: User | null;
  accountHolderName?: string;
  onClose: () => void;
  onOpenPortal?: () => void;
  notify: (message: string) => void;
}

interface ImageFile {
  file: File;
  preview: string;
}

const GST_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const DOCUMENT_LABELS: Record<KycType, string> = {
  aadhar: "Aadhaar Card",
  passport: "Passport",
  driving_license: "Driving Licence",
};

const normalizeStatus = (value: unknown): string =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const isApprovedStatus = (value: unknown): boolean => {
  const status = normalizeStatus(value);
  return status === "approved" || status === "active";
};

function isVendorApproved(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  const response = value as Record<string, unknown>;

  if (
    isApprovedStatus(response.status) ||
    isApprovedStatus(response.vendor_status)
  ) {
    return true;
  }

  if (
    response.vendor &&
    typeof response.vendor === "object" &&
    isApprovedStatus(
      (response.vendor as Record<string, unknown>).status,
    )
  ) {
    return true;
  }

  if (
    response.data &&
    typeof response.data === "object" &&
    isVendorApproved(response.data)
  ) {
    return true;
  }

  if (
    response.application &&
    typeof response.application === "object" &&
    isVendorApproved(response.application)
  ) {
    return true;
  }

  return false;
}

function validateImage(file: File): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Upload JPG, PNG, or WEBP images only.";
  }

  if (file.size > 5 * 1024 * 1024) {
    return "Each image must be 5 MB or smaller.";
  }

  return null;
}

export default function VendorApplicationDialog({
  open,
  currentUser,
  accountHolderName: initialAccountHolderName = "",
  onClose,
  onOpenPortal = () => undefined,
  notify,
}: Props) {
  const [application, setApplication] =
    useState<VendorApplication | null>(null);

  const [kycDocuments, setKycDocuments] =
    useState<VendorKycDocument[]>([]);

  const [loading, setLoading] = useState(false);
  const [submittingApplication, setSubmittingApplication] = useState(false);
  const [submittingKyc, setSubmittingKyc] = useState(false);

  const [error, setError] = useState("");

  // Business details
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");

  // KYC details
  const [documentType, setDocumentType] = useState<KycType>("aadhar");
  const [documentNumber, setDocumentNumber] = useState("");
  const [frontImage, setFrontImage] = useState<ImageFile | null>(null);
  const [backImage, setBackImage] = useState<ImageFile | null>(null);

  const portalOpenedRef = useRef(false);
  const checkingRef = useRef(false);

  const businessNameEditedRef = useRef(false);
  const gstNumberEditedRef = useRef(false);

  const callbacksRef = useRef({ onClose, onOpenPortal, notify });

  useEffect(() => {
    callbacksRef.current = { onClose, onOpenPortal, notify };
  }, [onClose, onOpenPortal, notify]);

  const openPortalIfApproved = useCallback(
    (latest: unknown): boolean => {
      if (!isVendorApproved(latest)) {
        return false;
      }

      if (portalOpenedRef.current) {
        return true;
      }

      portalOpenedRef.current = true;

      callbacksRef.current.notify(
        "Your vendor account is approved! Opening Vendor Portal...",
      );

      callbacksRef.current.onClose();
      callbacksRef.current.onOpenPortal();

      return true;
    },
    [],
  );

  // Load application and KYC status
  const loadLatestStatus = useCallback(async (): Promise<void> => {
    const result = await vendorApi.getApplication();

    if (openPortalIfApproved(result)) {
      setApplication(result as VendorApplication);
      return;
    }

    const rawResult =
      result && typeof result === "object" && "data" in result
        ? (result as { data?: unknown }).data
        : result;

    const latest =
      rawResult && typeof rawResult === "object"
        ? (rawResult as VendorApplication)
        : null;

    setApplication(latest);

    if (!latest) {
      setKycDocuments([]);

      if (!businessNameEditedRef.current) {
        setBusinessName("");
      }

      if (!gstNumberEditedRef.current) {
        setGstNumber("");
      }

      return;
    }

    if (!businessNameEditedRef.current) {
      setBusinessName(latest.business_name ?? "");
    }

    if (!gstNumberEditedRef.current) {
      setGstNumber(latest.gst_number ?? "");
    }

    if (openPortalIfApproved(latest)) {
      return;
    }

    try {
      const documents = await vendorApi.getKYC();

      setKycDocuments(
        Array.isArray(documents)
          ? (documents as VendorKycDocument[])
          : [],
      );
    } catch (err) {
      console.error("Unable to load KYC documents:", err);
    }
  }, [openPortalIfApproved]);

  // Load application status only while the dialog is opened.
  // Do not poll every few seconds; status changes are loaded after submit/onboarding actions.
  useEffect(() => {
    if (!open) {
      portalOpenedRef.current = false;
      checkingRef.current = false;
      return;
    }

    setLoading(true);
    setError("");
    checkingRef.current = true;

    void loadLatestStatus()
      .catch((err) => {
        console.error("Unable to load vendor status:", err);
      })
      .finally(() => {
        checkingRef.current = false;
        setLoading(false);
      });
  }, [open, loadLatestStatus]);

  // Revoke image preview URLs
  useEffect(() => {
    return () => {
      if (frontImage?.preview) {
        URL.revokeObjectURL(frontImage.preview);
      }

      if (backImage?.preview) {
        URL.revokeObjectURL(backImage.preview);
      }
    };
  }, [frontImage, backImage]);

  // Image selection
  const handleImage = (
    event: ChangeEvent<HTMLInputElement>,
    side: "front" | "back",
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const validationError = validateImage(file);

    if (validationError) {
      setError(validationError);
      event.target.value = "";
      return;
    }

    setError("");

    const image: ImageFile = {
      file,
      preview: URL.createObjectURL(file),
    };

    if (side === "front") {
      setFrontImage((previous) => {
        if (previous) URL.revokeObjectURL(previous.preview);
        return image;
      });
    } else {
      setBackImage((previous) => {
        if (previous) URL.revokeObjectURL(previous.preview);
        return image;
      });
    }

    event.target.value = "";
  };

  // Submit vendor application
  const handleApplicationSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");

    if (submittingApplication) return;

    if (application) {
      try {
        await loadLatestStatus();
        setError(
          "Your application already exists. Its latest status has been refreshed.",
        );
      } catch {
        setError("Unable to refresh your application status.");
      }

      return;
    }

    const name = businessName.trim();
    const gst = gstNumber.trim().toUpperCase();
    const pan = panNumber.trim().toUpperCase();

    if (name.length < 2) {
      setError("Enter your hotel or property name.");
      return;
    }

    if (gst && !GST_REGEX.test(gst)) {
      setError("Enter a valid 15-character GST number.");
      return;
    }

    if (pan && !PAN_REGEX.test(pan)) {
      setError("Enter a valid PAN number.");
      return;
    }

    try {
      setSubmittingApplication(true);

      const createdApplication = await vendorApi.onboard({
        business_name: name,
        ...(gst ? { gst_number: gst } : {}),
        ...(pan ? { pan_number: pan } : {}),
      });

      businessNameEditedRef.current = false;
      gstNumberEditedRef.current = false;

      setBusinessName(name);
      setGstNumber(gst);
      setApplication(createdApplication as VendorApplication);

      notify("Vendor application submitted successfully.");

      try {
        await loadLatestStatus();
      } catch {
        setApplication(createdApplication as VendorApplication);
      }
    } catch (err) {
      console.error("Vendor application error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit application.",
      );
    } finally {
      setSubmittingApplication(false);
    }
  };

  // Submit KYC documents
  const handleKycSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");

    if (submittingKyc) return;

    if (!application) {
      setError("Submit your vendor application first.");
      return;
    }

    if (isVendorApproved(application)) {
      openPortalIfApproved(application);
      return;
    }

    if (!documentNumber.trim()) {
      setError("Document number is required.");
      return;
    }

    if (!frontImage) {
      setError("Choose the front image of your identity document.");
      return;
    }

    const existingDocument = kycDocuments.find(
      (doc) => doc.type === documentType,
    );

    const documentStatus = normalizeStatus(existingDocument?.status);

    if (documentStatus === "pending") {
      setError("This document is already pending review.");
      return;
    }

    if (documentStatus === "approved") {
      setError("This document is already approved.");
      return;
    }

    try {
      setSubmittingKyc(true);

      const submittedDocument = await vendorApi.submitKYC({
        type: documentType,
        doc_number: documentNumber.trim(),
        front_image: frontImage.file,
        back_image: backImage.file,
      });

      setKycDocuments([{
        id: submittedDocument.id,
        type: documentType,
        status: submittedDocument.status,
        doc_number: submittedDocument.doc_number || documentNumber.trim(),
      }]);
      notify("KYC document uploaded and sent to Admin for review.");

      setDocumentNumber("");
      setFrontImage(null);
      setBackImage(null);

      await loadLatestStatus();
    } catch (err) {
      console.error("KYC submission error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit KYC document.",
      );
    } finally {
      setSubmittingKyc(false);
    }
  };

  const status = normalizeStatus(application?.status);

  const rejectedDocument = kycDocuments.find(
    (doc) => normalizeStatus(doc.status) === "rejected",
  );

  const pendingDocument = kycDocuments.find(
    (doc) => normalizeStatus(doc.status) === "pending",
  );

  const approvedDocument = kycDocuments.find(
    (doc) => normalizeStatus(doc.status) === "approved",
  );

  const showKycForm =
    Boolean(application) &&
    status !== "approved" &&
    status !== "active" &&
    !pendingDocument &&
    !approvedDocument;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="vendor-application-title"
      className="vendor-application-dialog"
    >
      <DialogTitle id="vendor-application-title" className="vendor-application-dialog__title">
        Become a hotel partner
      </DialogTitle>

      <DialogContent className="vendor-application-dialog__content">
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography color="text.secondary">
            Use one account for guest stays and hotelier management.
          </Typography>

          <Typography variant="body2">
            Login User ID: {currentUser?.id != null ? String(currentUser.id) : "Not available"}
          </Typography>

          {loading && !application && (
            <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
              <CircularProgress size={26} />
            </Box>
          )}

          {error && <Alert severity="error">{error}</Alert>}

          {isVendorApproved(application) && (
            <Alert severity="success">
              Admin approved your vendor account. Opening Vendor Portal...
            </Alert>
          )}

          {status === "rejected" && (
            <Alert severity="error">
              Your vendor application was rejected.
              {application.rejection_reason && (
                <Typography component="div" variant="body2" sx={{ mt: 0.5 }}>
                  Reason: {application.rejection_reason}
                </Typography>
              )}
            </Alert>
          )}

          {status !== "approved" &&
            status !== "active" &&
            status !== "rejected" &&
            rejectedDocument && (
              <Alert severity="error">
                Your KYC document was rejected. Please follow the review
                instructions before resubmitting.
                {rejectedDocument.rejection_reason && (
                  <Typography component="div" variant="body2" sx={{ mt: 0.5 }}>
                    Reason: {rejectedDocument.rejection_reason}
                  </Typography>
                )}
              </Alert>
            )}

          {status !== "approved" &&
            status !== "active" &&
            status !== "rejected" &&
            !rejectedDocument &&
            pendingDocument && (
              <Alert severity="info">
                Your document is pending admin review.
              </Alert>
            )}

          {application && (
            <Box>
              <Typography variant="subtitle2">
                Vendor application status
              </Typography>

              <Typography>
                {status === "approved" || status === "active"
                  ? "Approved"
                  : status === "rejected"
                    ? "Rejected"
                    : status === "pending"
                      ? "Pending review"
                      : status || "Submitted"}
              </Typography>
            </Box>
          )}

          {!application && (
            <Box
              component="form"
              onSubmit={handleApplicationSubmit}
              noValidate
            >
              <Stack spacing={2}>
                <Typography variant="h6">
                  Business details
                </Typography>

                <TextField
                  label="Hotel or property name"
                  value={businessName}
                  onChange={(event) => {
                    businessNameEditedRef.current = true;
                    setBusinessName(event.target.value);
                  }}
                  required
                  fullWidth
                />

                <Box className="vendor-application-dialog__split">
                  <TextField
                    label="GST number"
                    value={gstNumber}
                    onChange={(event) => {
                      gstNumberEditedRef.current = true;
                      setGstNumber(event.target.value.toUpperCase());
                    }}
                    fullWidth
                    helperText="Optional if not registered"
                  />

                  <TextField
                    label="PAN number"
                    value={panNumber}
                    onChange={(event) =>
                      setPanNumber(event.target.value.toUpperCase())
                    }
                    fullWidth
                    helperText="Optional"
                  />
                </Box>

                <Button
                  type="submit"
                  variant="contained"
                  disabled={submittingApplication}
                >
                  {submittingApplication
                    ? "Submitting..."
                    : "Apply as hotel partner"}
                </Button>
              </Stack>
            </Box>
          )}

          {kycDocuments.length > 0 && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Submitted documents
              </Typography>

              <Stack spacing={1}>
                {kycDocuments.map((document) => (
                  <Box
                    key={document.id}
                    sx={{
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 1,
                      p: 1.5,
                    }}
                  >
                    <Typography>
                      {DOCUMENT_LABELS[document.type] ?? document.type}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                    >
                      Document:{" "}
                      {document.doc_number ??
                        document.documentNumber ??
                        "Submitted"}
                    </Typography>

                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 600 }}
                      color={
                        normalizeStatus(document.status) === "approved"
                          ? "success.main"
                          : normalizeStatus(document.status) === "rejected"
                            ? "error.main"
                            : "text.secondary"
                      }
                    >
                      {normalizeStatus(document.status) === "rejected"
                        ? "Rejected document"
                        : normalizeStatus(document.status)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {showKycForm && (
            <Box component="form" onSubmit={handleKycSubmit}>
              <Stack spacing={2}>
                <Typography variant="h6">
                  Identity verification
                </Typography>

                <TextField
                  select
                  label="Document type"
                  value={documentType}
                  onChange={(event) =>
                    setDocumentType(event.target.value as KycType)
                  }
                  fullWidth
                  required
                >
                  <MenuItem value="aadhar">Aadhaar Card</MenuItem>
                  <MenuItem value="passport">Passport</MenuItem>
                  <MenuItem value="driving_license">
                    Driving Licence
                  </MenuItem>
                </TextField>

                <TextField
                  label="Document number"
                  value={documentNumber}
                  onChange={(event) =>
                    setDocumentNumber(event.target.value)
                  }
                  required
                  fullWidth
                />

                <Box>
                  <Button
                    component="label"
                    variant="outlined"
                    fullWidth
                  >
                    Upload front image
                    <input
                      hidden
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => handleImage(event, "front")}
                    />
                  </Button>

                  {frontImage && (
                    <Typography
                      variant="caption"
                      sx={{ display: "block" }}
                    >
                      Front image: {frontImage.file.name}
                    </Typography>
                  )}
                </Box>

                <Box>
                  <Button
                    component="label"
                    variant="outlined"
                    fullWidth
                  >
                    Upload back image
                    <input
                      hidden
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => handleImage(event, "back")}
                    />
                  </Button>

                  {backImage && (
                    <Typography
                      variant="caption"
                      sx={{ display: "block" }}
                    >
                      Back image: {backImage.file.name}
                    </Typography>
                  )}
                </Box>

                <Button
                  type="submit"
                  variant="contained"
                  disabled={submittingKyc}
                >
                  {submittingKyc
                    ? "Uploading..."
                    : "Submit one government ID proof"}
                </Button>
              </Stack>
            </Box>
          )}

          {isVendorApproved(application) && (
            <Button
              variant="contained"
              onClick={() => openPortalIfApproved(application)}
            >
              Open Vendor Portal
            </Button>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}