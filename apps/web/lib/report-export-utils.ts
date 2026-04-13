/**
 * PDF Export utility for termly student reports.
 *
 * STATUS: Temporarily disabled — jsPDF is a browser-only library that conflicts
 * with Next.js SSR/Turbopack static analysis. The full implementation is preserved
 * in the commented block below and will be restored once we move generation into
 * a dedicated server-side API route (e.g. /api/reports/export) that returns a
 * PDF buffer/stream.
 *
 * Original implementation reference:
 *
 *   const jsPDF = (await import('jspdf')).default;
 *   await import('jspdf-autotable');
 *   const { student, scores, gradingSystem, reportStatus, school, metadata } = data;
 *   const doc = new jsPDF() as any;
 *   // ... full layout code ...
 *   doc.save(`${student.lastName}_${student.admissionNumber}_Report.pdf`);
 */
export const generateTermlyReportPDF = async (_data: any): Promise<void> => {
    console.warn(
        "[PDF Export] Temporarily disabled. Awaiting server-side API route integration."
    );
};
