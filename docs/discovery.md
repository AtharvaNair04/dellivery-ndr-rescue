# Dellivery NDR rescue pilot

The NDR desk in Gurugram works from spreadsheets and calls customers manually. The brief reports that the desk reaches about 35% of customers, often after the return process has begun. Customers need to correct a delivery in their language without waiting for a call. Desk agents need a shared queue and a complete history when they intervene. The ops lead needs evidence of fewer returns, while couriers need one actionable instruction per attempt.

## Pilot workflow

Poll the TMS and deduplicate NDRs. Begin a reason-specific chat in the preferred language and adapt to the customer’s reply. Confirm the exact decision before writing a new slot, address, payment mode, or return. Send one reminder to nonresponders, then transfer the case to the desk. Respect opt-out immediately. Pilot scope covers the WhatsApp-style web chat and sandbox TMS. Real WhatsApp delivery, payments collection, courier routing, production identity linkage, voice calling, and refunds are outside scope.

## Measures and risks

Measure RTO rate as pilot NDR shipments eventually returned divided by pilot NDR shipments with a mature observation window. The client’s four-week target is below 24% from 31%. Compare matched brand, region, reason and attempt cohorts. Measure successful re-attempt delivery divided by shipments re-attempted, with a target above 70%. Track median NDR-to-resolution time against the two-hour target and the share contacted within 30 minutes. Monitor delivery confirmation, replies, intervention rate and write failures for the first week. Report recorded rescue actions separately from parcels actually delivered. Estimate operating cost per verified incremental rescue using messaging and agent labor costs.

Use one durable operation identity for each confirmed write and reuse it through response loss. A successful response or an idempotent replay must precede customer confirmation. For a wrong reschedule, pause automation, show the customer confirmation and TMS write together, have the desk verify courier dispatch and arrange the correction, then audit the cause. A delayed polling backlog can violate contact latency, so track oldest unseen NDR and throttle within the sandbox budget. Capture minimal customer data, restrict access to transcripts and avoid exporting message text in logs. Track confirmation and address parsing misses by language before broadening rollout.
