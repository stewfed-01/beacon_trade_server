import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Lead } from "../models/Lead";
import { Quote, IQuoteItem } from "../models/Quote";

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI not found");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  // Find all leads where source is quote_form
  const quoteLeads: any[] = await Lead.find({ source: "quote_form" as any }).lean();

  console.log(`Found ${quoteLeads.length} quote leads in leads collection.`);

  for (const lead of quoteLeads) {
    // Check if quote already migrated
    const existing = await Quote.findOne({
      "contact.phone": lead.phone,
      createdAt: {
        $gte: new Date(lead.createdAt.getTime() - 60000),
        $lte: new Date(lead.createdAt.getTime() + 60000),
      },
    });

    if (existing) {
      console.log(`Lead ${lead._id} already exists as quote ${existing.quoteNumber}. Skipping.`);
      continue;
    }

    // Parse items from message
    const msg = lead.message || "";
    const items: IQuoteItem[] = [];

    // Parse lines like "1. 4 pcs x Silicone Applicator Gun" or "2. 1 set x Enox Top Patch Fitting"
    const lines = msg.split("\n");
    let division = "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      const divMatch = line.match(/\[Division:\s*([^\]]+)\]/i);
      if (divMatch) {
        division = divMatch[1].trim();
        continue;
      }

      // Regex matching: "1. 4 pcs x Silicone Applicator Gun" or "4 pcs x Silicone Applicator Gun"
      const match = line.match(/^(?:\d+[\.\)]\s*)?(\d+)\s*(pcs|box|carton|roll|cartridge|sausage|tube|set|sheet|kg|metre|bag)\s*(?:x|of|-)?\s*(.+)$/i);
      if (match) {
        const qty = parseInt(match[1], 10) || 1;
        const unit = match[2].toLowerCase() as any;
        let nameAndSpecs = match[3].trim();

        let brandName: string | undefined = undefined;
        // Check if starts with a known brand or brand in parentheses
        if (nameAndSpecs.toLowerCase().startsWith("enox ")) {
          brandName = "Enox";
        } else if (nameAndSpecs.toLowerCase().startsWith("dow ") || nameAndSpecs.toLowerCase().startsWith("dow ")) {
          brandName = "DOW";
        } else if (nameAndSpecs.toLowerCase().startsWith("sika ")) {
          brandName = "Sika";
        }

        items.push({
          name: nameAndSpecs,
          quantity: qty,
          unit,
          brandName,
        });
      }
    }

    if (items.length === 0) {
      items.push({
        name: "General Material / Hardware Inquiry",
        quantity: 1,
        unit: "pcs",
        note: msg,
      });
    }

    let finalNotes = msg;
    if (division && !finalNotes.includes(`[Division:`)) {
      finalNotes = `[Division: ${division}]\n${finalNotes}`;
    }

    const newQuote = new Quote({
      channel: "website_form",
      status: lead.status === "quoted" ? "quoted" : "received",
      contact: {
        name: lead.name,
        company: lead.company,
        phone: lead.phone,
        email: lead.email,
        city: lead.city || "Navi Mumbai",
      },
      items,
      notes: finalNotes,
      internalNotes: lead.notes || [],
      createdAt: lead.createdAt,
      updatedAt: lead.updatedAt,
    });

    await newQuote.save();
    console.log(`✅ Migrated lead ${lead._id} to Quote ${newQuote.quoteNumber}`);

    // Optionally remove the quote_form lead from the leads collection so leads collection only has general inquiries
    await Lead.findByIdAndDelete(lead._id);
    console.log(`🗑️ Removed lead ${lead._id} from leads collection`);
  }

  const quotesCount = await Quote.countDocuments();
  console.log(`Total quotes in quotes collection: ${quotesCount}`);

  await mongoose.disconnect();
  console.log("Disconnected.");
}

run().catch((e) => {
  console.error("Migration error:", e);
  process.exit(1);
});
