const db = require("../config/db");
const PDFDocument = require("pdfkit");
const nodemailer = require("nodemailer");

// EMAIL CONFIGURATION
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT || 587),
  secure: Number(process.env.EMAIL_PORT || 587) === 465,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// FETCH NEGOTIATION DETAILS
const getNegotiationDocumentData = async (rfqId, negotiationId) => {
  const [rows] = await db.query(
    `SELECT
        n.*,
        r.rfq_number,
        r.rfq_title,
        q.quotation_number,
        q.grand_total,
        rs.supplier_id,
        s.supplier_name,
        s.company_name,
        s.email
     FROM rfq_negotiations n
     INNER JOIN rfqs r ON r.id = n.rfq_id
     INNER JOIN supplier_quotations q ON q.id = n.quotation_id
     INNER JOIN rfq_suppliers rs ON rs.id = q.rfq_supplier_id
     INNER JOIN suppliers s ON s.id = rs.supplier_id
     WHERE n.rfq_id = ? AND n.id = ?
     LIMIT 1`,
    [rfqId, negotiationId],
  );

  if (!rows.length) {
    throw new Error("Negotiation record not found.");
  }

  return rows[0];
};

// GENERATE PDF BUFFER
const generateNegotiationPDF = (data) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: 50,
        bottom: 50,
        left: 50,
        right: 50,
      },
    });

    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const money = (value) =>
      `Rs. ${Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

    // HEADER
    doc
      .fontSize(22)
      .fillColor("#174A85")
      .text("SRM SYSTEM", { align: "center" });

    doc.fontSize(15).fillColor("#222222").text("SUPPLIER NEGOTIATION REPORT", {
      align: "center",
    });

    doc.moveDown(1);

    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#174A85").stroke();

    doc.moveDown(1.5);

    // RFQ DETAILS
    doc.fontSize(13).fillColor("#174A85").text("RFQ DETAILS");

    doc.moveDown(0.5);

    doc.fontSize(10).fillColor("#222222");

    doc.text(`RFQ Number: ${data.rfq_number}`);
    doc.text(`RFQ Title: ${data.rfq_title}`);
    doc.text(`Quotation Number: ${data.quotation_number || "N/A"}`);

    doc.moveDown(1);

    // SUPPLIER DETAILS
    doc.fontSize(13).fillColor("#174A85").text("SUPPLIER DETAILS");

    doc.moveDown(0.5);

    doc.fontSize(10).fillColor("#222222");

    doc.text(`Supplier: ${data.supplier_name}`);
    doc.text(`Company: ${data.company_name || "N/A"}`);
    doc.text(`Supplier Email: ${data.email || "N/A"}`);

    doc.moveDown(1);

    // NEGOTIATION DETAILS
    doc.fontSize(13).fillColor("#174A85").text("NEGOTIATION DETAILS");

    doc.moveDown(0.5);

    doc.fontSize(10).fillColor("#222222");

    doc.text(`Negotiation Round: ${data.round_number}`);
    doc.text(
      `Negotiation Date: ${new Date(data.created_at || Date.now()).toLocaleDateString("en-IN")}`,
    );
    doc.text(`Negotiated By: ${data.negotiated_by || "N/A"}`);

    doc.moveDown(1);

    // AMOUNT DETAILS
    doc.fontSize(13).fillColor("#174A85").text("PRICE SUMMARY");

    doc.moveDown(0.5);

    doc.fontSize(10).fillColor("#222222");

    doc.text(`Original Quotation Amount: ${money(data.original_amount)}`);

    doc.text(`Revised Negotiated Amount: ${money(data.revised_amount)}`);

    const savings = Number(data.original_amount) - Number(data.revised_amount);

    doc.text(`Price Difference: ${money(savings)}`);

    doc.moveDown(1);

    // STATUS
    doc.fontSize(13).fillColor("#174A85").text("NEGOTIATION STATUS");

    doc.moveDown(0.5);

    doc.fontSize(11).fillColor("#222222").text(data.status);

    doc.moveDown(1);

    // REMARKS
    doc.fontSize(13).fillColor("#174A85").text("NEGOTIATION REMARKS");

    doc.moveDown(0.5);

    doc
      .fontSize(10)
      .fillColor("#222222")
      .text(data.negotiation_remarks || "No remarks provided.", {
        width: 490,
        lineGap: 4,
      });

    doc.moveDown(2);

    doc
      .fontSize(9)
      .fillColor("#777777")
      .text(
        "This document contains the recorded supplier negotiation details.",
        {
          align: "center",
        },
      );

    doc.end();
  });
};

// PREVIEW / DOWNLOAD PDF
exports.downloadNegotiationPDF = async (req, res) => {
  try {
    const { id, negotiationId } = req.params;

    const data = await getNegotiationDocumentData(id, negotiationId);
    const pdfBuffer = await generateNegotiationPDF(data);

    res.setHeader("Content-Type", "application/pdf");

    const disposition = req.query.download === "1" ? "attachment" : "inline";

    const fileName = `Negotiation-${data.rfq_number}-Round-${data.round_number}.pdf`;

    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${fileName}"`,
    );

    res.send(pdfBuffer);
  } catch (error) {
    console.error("Negotiation PDF Error:", error);

    res.status(500).json({
      success: false,
      message: error.message || "Unable to generate negotiation PDF.",
    });
  }
};

// SEND NEGOTIATION PDF THROUGH EMAIL
exports.emailNegotiationPDF = async (req, res) => {
  try {
    const { id, negotiationId } = req.params;

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(500).json({
        success: false,
        message: "Email configuration is missing in backend .env.",
      });
    }

    const data = await getNegotiationDocumentData(id, negotiationId);

    if (!data.email) {
      return res.status(400).json({
        success: false,
        message: "Supplier email address is not available.",
      });
    }

    const pdfBuffer = await generateNegotiationPDF(data);

    await transporter.sendMail({
      from: `"SRM System" <${process.env.EMAIL_USER}>`,
      to: data.email,
      subject: `Negotiation Report - ${data.rfq_number}`,
      text: `Dear ${data.supplier_name},

Please find attached the negotiation report for ${data.rfq_number}.

Negotiation Round: ${data.round_number}
Revised Amount: Rs. ${Number(data.revised_amount).toFixed(2)}
Status: ${data.status}

Regards,
SRM Procurement Team`,

      attachments: [
        {
          filename: `Negotiation-${data.rfq_number}-Round-${data.round_number}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    // RECORD EMAIL ACTIVITY
    await db.query(
      `INSERT INTO rfq_activity_logs
       (rfq_id, supplier_id, action, description, performed_by)
       VALUES (?, ?, ?, ?, ?)`,
      [
        id,
        data.supplier_id,
        "Negotiation Email Sent",
        `Negotiation PDF sent to ${data.email}. Round ${data.round_number}.`,
        "Administrator",
      ],
    );

    res.json({
      success: true,
      message: `Negotiation PDF sent successfully to ${data.email}.`,
      recipient: data.email,
    });
  } catch (error) {
    console.error("Negotiation Email Error:", error);

    res.status(500).json({
      success: false,
      message: error.message || "Unable to send negotiation email.",
    });
  }
};
