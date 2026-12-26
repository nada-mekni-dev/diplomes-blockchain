import QRCode from "qrcode";

const NAVY = [20, 33, 61];
const CYAN = [10, 129, 150];

export async function makeCertificate(d) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = 297, H = 210, cx = W / 2;

  doc.setDrawColor(...CYAN); doc.setLineWidth(1.2); doc.rect(8, 8, W - 16, H - 16);
  doc.setLineWidth(0.3); doc.rect(12, 12, W - 24, H - 24);

  // Logo : disque cyan et bonnet
  doc.setDrawColor(...NAVY); doc.setLineWidth(0.8);
  doc.setFillColor(34, 193, 214); doc.circle(cx, 34, 11, "FD");
  doc.setFillColor(255, 255, 255);
  doc.lines([[9, 5], [-9, 5], [-9, -5]], cx, 28, [1, 1], "FD", true);

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(String(d.institution || "Attestia").toUpperCase(), cx, 54, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(24);
  doc.text("ATTESTATION DE DIPLOME", cx, 68, { align: "center" });

  doc.setFontSize(12); doc.text("Il est certifie que", cx, 82, { align: "center" });
  doc.setTextColor(...CYAN); doc.setFont("helvetica", "bold"); doc.setFontSize(30);
  doc.text(d.name || "", cx, 98, { align: "center", maxWidth: W - 60 });

  doc.setTextColor(...NAVY); doc.setFont("helvetica", "normal"); doc.setFontSize(12);
  doc.text(`a obtenu le diplome : ${d.degree || ""}`, cx, 112, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(17);
  doc.text(doc.splitTextToSize(d.title || "", W - 70), cx, 124, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(12);
  doc.text(`Filiere : ${d.program || ""}`, cx, 138, { align: "center" });
  doc.text(`Date d'obtention : ${d.date || ""}${d.expires ? `   -   Valable jusqu'au : ${d.expires}` : ""}`, cx, 146, { align: "center" });

  const qr = await QRCode.toDataURL(d.url, { errorCorrectionLevel: "L", margin: 1, width: 600 });
  doc.addImage(qr, "PNG", W - 64, H - 64, 40, 40);
  doc.setFontSize(9); doc.text("Scannez pour verifier", W - 44, H - 19, { align: "center" });

  doc.setFontSize(9);
  doc.text(`Reference : ${d.ref || ""}`, 22, H - 34);
  doc.setFont("courier", "normal"); doc.setFontSize(7);
  doc.text(["Empreinte :", String(d.hash || "").slice(0, 34), String(d.hash || "").slice(34)], 22, H - 29);

  doc.save(`attestation-${String(d.ref || "document").replace(/[^\w-]+/g, "_")}.pdf`);
}