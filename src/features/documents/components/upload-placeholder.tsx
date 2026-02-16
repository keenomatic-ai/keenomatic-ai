import Link from "next/link";

interface UploadPlaceholderProps {
  isPaid: boolean;
  uploadsPerMonth: number;
}

export function UploadPlaceholder({
  isPaid,
  uploadsPerMonth,
}: UploadPlaceholderProps) {
  if (!isPaid) {
    return (
      <div className="rounded-lg bg-gray-50 p-8 text-center">
        <p className="text-gray-500">
          Upgrade to Pro to access document processing.
        </p>
        <Link
          href="/pricing"
          className="mt-4 inline-block rounded-md bg-gray-900 px-6 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Upgrade Now
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
      <p className="text-gray-500">
        PDF upload pipeline coming soon. Your plan supports up to{" "}
        {uploadsPerMonth === -1 ? "unlimited" : uploadsPerMonth} uploads per
        month.
      </p>
    </div>
  );
}
