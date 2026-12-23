/* ============================================================
   AGS CRM · sample data (fictional people, firms and figures)
   Dates are generated relative to today so the records always look current.
   ============================================================ */
const Seed = (() => {
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function build() {
    const R = rng(20271221);
    const pick = a => a[Math.floor(R() * a.length)];
    const wpick = pairs => { const tot = pairs.reduce((s, p) => s + p[1], 0); let x = R() * tot; for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs[0][0]; };
    const between = (a, b) => a + Math.floor(R() * (b - a + 1));
    const T = today();
    const ago = n => addDays(T, -n), ahead = n => addDays(T, n);
    const D = { leads: [], clients: [], cases: [], partners: [], agents: [], tasks: [], payments: [], comms: [], docs: [], staff: [] };
    const seq = {}; const id = (mod) => { const s = SCHEMA[mod]; seq[mod] = (seq[mod] || 0) + 1; return s.prefix + pad(seq[mod], s.pad); };

    /* ---- Staff ---- */
    const staffRows = [
      ['Grace Njeri Kamau', 'Managing Director', 'Management', 'Admin', ['Work Abroad', 'Study Abroad', 'Business Services'], 0, 0],
      ['Daniel Otieno', 'Operations Manager', 'Operations', 'Manager', ['Visa Consultancy', 'Immigration Consultancy'], 10, 3],
      ['Faith Chebet', 'Senior Consultant, Work Abroad', 'Consulting', 'Consultant', ['Work Abroad', 'Candidate Mobility Programme'], 25, 6],
      ['Brian Mutua', 'Consultant, Study Abroad', 'Consulting', 'Consultant', ['Study Abroad', 'Document Assistance'], 25, 6],
      ['Mercy Akinyi', 'Visa and Immigration Consultant', 'Consulting', 'Consultant', ['Visa Consultancy', 'Immigration Consultancy', 'Travel & Tours'], 20, 5],
      ['Kevin Wekesa', 'Finance Officer', 'Finance', 'Finance', [], 0, 0],
      ['Irene Wambui', 'Client Care Officer', 'Client Care', 'Consultant', ['Document Assistance', 'Travel & Tours'], 15, 3],
      ['Collins Rotich', 'Business Development Lead', 'Growth', 'Manager', ['Business Services', 'Candidate Mobility Programme'], 30, 4],
    ];
    staffRows.forEach((s, i) => {
      const nm = s[0].split(' ');
      D.staff.push({ id: id('staff'), name: s[0], title: s[1], dept: s[2], email: (nm[0] + '.' + nm[nm.length - 1]).toLowerCase() + '@example.com', phone: '+254 7' + between(10, 29) + ' ' + between(100, 999) + ' ' + between(100, 999), supervisor: ({ 0: '', 1: 'AGS-S-01', 2: 'AGS-S-02', 3: 'AGS-S-02', 4: 'AGS-S-08', 5: 'AGS-S-01', 6: 'AGS-S-02', 7: 'AGS-S-01' })[i], start: ago(between(200, 1400)), status: 'Active', role: s[3], service_lines: s[4], lead_target: s[5], conv_target: s[6], notes: '' });
    });
    const consultants = D.staff.filter(s => ['Consultant', 'Manager'].includes(s.role) && s.lead_target > 0).map(s => s.id);

    /* ---- Partners ---- */
    const partnerRows = [
      ['Gulf Hospitality Staffing LLC', 'Recruitment Agency', 'UAE', 'Dubai', 'Hospitality and facilities staffing', 'Signed', 'Completed', 'Active'],
      ['Al Noor Healthcare Group', 'Employer', 'Qatar', 'Doha', 'Nursing and allied health roles', 'Signed', 'Completed', 'Active'],
      ['Northbridge University', 'University/College', 'United Kingdom', 'Leeds', 'Undergraduate and masters admissions', 'Signed', 'Completed', 'Active'],
      ['Maple Ridge College', 'University/College', 'Canada', 'Ontario', 'Diploma and post-graduate pathways', 'Signed', 'Completed', 'Active'],
      ['Baltic Logistics Recruitment', 'Recruitment Agency', 'Poland', 'Warsaw', 'Drivers and warehouse operatives', 'In Negotiation', 'In Progress', 'Due Diligence'],
      ['Southern Cross Education Services', 'University/College', 'Australia', 'Melbourne', 'Student placements', 'Signed', 'Completed', 'Active'],
      ['Riyadh Facility Services Co.', 'Employer', 'Saudi Arabia', 'Riyadh', 'Housekeeping and security staff', 'Not Started', 'Not Started', 'Prospective'],
      ['SkyWay Travel Partners', 'Travel Partner', 'Kenya', 'Nairobi', 'Flights, hotels and tour packages', 'Signed', 'Completed', 'Active'],
      ['Rhein Care Recruitment GmbH', 'Recruitment Agency', 'Germany', 'Cologne', 'Care workers with language training', 'In Negotiation', 'In Progress', 'Due Diligence'],
      ['Skills Forward Training Centre', 'Training Provider', 'Kenya', 'Nairobi', 'Pre-departure and language training', 'Signed', 'Completed', 'Active'],
    ];
    partnerRows.forEach((p, i) => {
      const ok = p[6] === 'Completed';
      D.partners.push({ id: id('partners'), name: p[0], type: p[1], country: p[2], city: p[3], website: 'www.' + p[0].toLowerCase().replace(/[^a-z]+/g, '') + '.example', contact: pick(['Layla Hassan', 'Michael Brandt', 'Aisha Khan', 'Tomasz Nowak', 'Priya Nair', 'Sarah Bennett']), role: pick(['Partnerships Manager', 'Recruitment Director', 'Admissions Officer', 'Operations Lead']), email: 'partners@' + p[0].toLowerCase().replace(/[^a-z]+/g, '') + '.example', phone: '+' + between(30, 971) + ' ' + between(100, 999) + ' ' + between(1000, 9999), service: p[4], agreement_status: p[5], agreement_start: p[5] === 'Signed' ? ago(between(60, 500)) : '', agreement_end: p[5] === 'Signed' ? ahead(between(40, 600)) : '', dd_status: p[6], licence_checked: ok ? 'Yes' : (p[6] === 'In Progress' ? 'Yes' : 'No'), ref_checked: ok ? 'Yes' : 'No', data_terms: ok ? 'Yes' : 'No', status: p[7], owner: pick(['AGS-S-02', 'AGS-S-08']), last_contact: ago(between(2, 50)), notes: ok ? '' : 'Do not share candidate data until due diligence and data terms are complete.' });
    });
    /* One active partner with an exception for the control checklist */
    D.partners[5].data_terms = 'No';

    /* ---- Agents ---- */
    const agentRows = [
      ['Wanjiku Ndegwa', 'Individual', 'Nairobi', 'Active', 'Yes', 'Per placement', 'KES 15,000'],
      ['Coastline Education Link', 'Agency', 'Mombasa', 'Active', 'Yes', 'Percentage of fee', '10%'],
      ['Rift Valley Youth Network', 'Community Group', 'Eldoret', 'Active', 'Yes', 'Flat fee', 'KES 5,000'],
      ['Peter Simiyu', 'Individual', 'Kakamega', 'Screening', 'No', 'Per placement', 'KES 12,000'],
      ['Lakeview Student Advisors', 'Agency', 'Kisumu', 'Agreement Pending', 'No', 'Percentage of fee', '8%'],
      ['Nairobi Campus Ambassadors', 'Community Group', 'Nairobi', 'Active', 'Yes', 'Flat fee', 'KES 3,000'],
    ];
    agentRows.forEach((a, i) => {
      const act = a[3] === 'Active';
      D.agents.push({ id: id('agents'), name: a[0], type: a[1], location: a[2] + ', Kenya', contact: a[0], phone: '+254 7' + between(10, 29) + ' ' + between(100, 999) + ' ' + between(100, 999), email: a[0].toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', source_code: 'AGT-' + pad(i + 1, 3), introduced: ago(between(30, 400)), screening: a[3], agreement_signed: a[4], agreement_date: a[4] === 'Yes' ? ago(between(20, 300)) : '', basis: a[5], rate: a[6], terms: '30 days after client payment', status: a[3], owner: 'AGS-S-08', comm_due: act ? between(2, 12) * 5000 : 0, comm_paid: act ? between(0, 6) * 5000 : 0, comm_ccy: 'KES', last_contact: ago(between(3, 60)), next_review: ahead(between(-10, 120)), notes: '' });
    });
    D.agents[3].status = 'Active'; /* active without a signed agreement: shows up on the checklist */

    /* ---- Leads ---- */
    const first = ['Wanjiru', 'Kamau', 'Achieng', 'Otieno', 'Njeri', 'Mwangi', 'Akinyi', 'Kiprop', 'Chebet', 'Mutua', 'Wambui', 'Omondi', 'Atieno', 'Kariuki', 'Nyambura', 'Barasa', 'Naliaka', 'Hassan', 'Fatuma', 'Abdi', 'Mercy', 'Brian', 'Faith', 'Kevin', 'Grace', 'Dennis', 'Esther', 'Collins', 'Linet', 'Victor', 'Joyce', 'Samuel', 'Cynthia', 'Peter', 'Irene', 'Allan', 'Beatrice', 'Joseph', 'Lucy', 'Martin'];
    const last = ['Mwangi', 'Otieno', 'Kamau', 'Wafula', 'Chebet', 'Njoroge', 'Ochieng', 'Kiplagat', 'Mutiso', 'Wekesa', 'Maina', 'Kibet', 'Njuguna', 'Adhiambo', 'Karanja', 'Mohamed', 'Simiyu', 'Rotich', 'Kimani', 'Odhiambo', 'Wanyama', 'Cheruiyot'];
    const used = new Set();
    const name = () => { let n; do { n = pick(first) + ' ' + pick(last); } while (used.has(n)); used.add(n); return n; };
    const svcDest = { 'Work Abroad': ['UAE', 'Qatar', 'Saudi Arabia', 'Poland', 'Germany'], 'Study Abroad': ['United Kingdom', 'Canada', 'Australia', 'Germany', 'New Zealand'], 'Visa Consultancy': ['United States', 'United Kingdom', 'Canada', 'UAE'], 'Travel & Tours': ['UAE', 'United Kingdom'], 'Immigration Consultancy': ['Canada', 'Australia', 'New Zealand'], 'Business Services': ['Kenya'], 'Candidate Mobility Programme': ['Germany', 'Poland', 'Romania'], 'Document Assistance': ['United Kingdom', 'Canada'] };
    const svcW = [['Work Abroad', 28], ['Study Abroad', 26], ['Visa Consultancy', 16], ['Travel & Tours', 8], ['Immigration Consultancy', 8], ['Candidate Mobility Programme', 8], ['Document Assistance', 4], ['Business Services', 2]];
    const srcW = [['Facebook', 18], ['Instagram', 14], ['WhatsApp', 16], ['Website', 12], ['Referral', 10], ['TikTok', 8], ['Walk-in', 6], ['Agent', 8], ['Youth Fund', 5], ['Event/Networking', 3]];
    const statusW = [['New', 6], ['Contacted', 6], ['Qualified', 5], ['Consultation Booked', 4], ['Proposal/Quotation Sent', 4], ['Awaiting Client', 3], ['Converted', 10], ['Not Qualified', 2], ['Lost', 3], ['Dormant', 2]];
    const actions = { New: 'Call to qualify', Contacted: 'Send service brochure on WhatsApp', Qualified: 'Book consultation', 'Consultation Booked': 'Confirm consultation slot', 'Proposal/Quotation Sent': 'Follow up on quotation', 'Awaiting Client': 'Chase missing documents' };
    for (let i = 0; i < 44; i++) {
      const status = wpick(statusW), service = wpick(svcW), source = wpick(srcW), live = LIVE_LEAD(status);
      const recv = ago(between(3, 140));
      const nm = name();
      D.leads.push({
        id: id('leads'), date_received: recv, full_name: nm, phone: '+254 7' + between(10, 29) + ' ' + between(100, 999) + ' ' + between(100, 999),
        email: nm.toLowerCase().replace(' ', '.') + '@example.com', country: 'Kenya', destination: pick(svcDest[service]), service, source,
        campaign: source === 'Youth Fund' ? 'Youth Fund outreach' : source === 'Referral' ? 'Client referral' : source === 'Facebook' ? 'Study abroad open week' : '',
        agent_id: source === 'Agent' ? pick(['AGS-G-001', 'AGS-G-002', 'AGS-G-003', 'AGS-G-006']) : '',
        assigned_to: pick(consultants), status, priority: wpick([['High', 3], ['Medium', 5], ['Low', 3]]),
        budget: between(4, 40) * 10000, budget_ccy: 'KES', consult_date: ['Consultation Booked', 'Proposal/Quotation Sent', 'Awaiting Client', 'Converted'].includes(status) ? addDays(recv, between(2, 12)) : '',
        last_contact: addDays(recv, between(0, Math.max(1, Math.min(30, daysBetween(recv, T))))),
        next_followup: live ? ahead(between(-6, 14)) : '', next_action: live ? actions[status] : '', score: between(1, 5), consent: R() > 0.06 ? 'Yes' : 'No',
        converted_client_id: '', notes: status === 'Lost' ? 'Went with another consultancy on price.' : status === 'Not Qualified' ? 'Does not meet minimum entry requirements.' : status === 'Dormant' ? 'No response after three attempts.' : '', created_by: pick(['AGS-S-07', 'AGS-S-02', 'AGS-S-03']),
      });
    }
    /* Two live leads with gaps, so the checklist has something to flag */
    D.leads[1].status = 'Contacted'; D.leads[1].next_followup = ''; D.leads[1].next_action = '';

    /* ---- Clients (converted leads + walk-ins) ---- */
    const mkClient = (lead, extra = {}) => {
      const cid = id('clients'); const svc = lead ? lead.service : extra.service;
      const reg = lead ? addDays(lead.consult_date || lead.date_received, between(1, 9)) : ago(between(20, 300));
      const signed = R() > 0.12;
      const c = {
        id: cid, date_registered: reg > T ? T : reg, lead_id: lead?.id || '', full_name: lead?.full_name || extra.full_name, preferred_name: (lead?.full_name || extra.full_name).split(' ')[0],
        phone: lead?.phone || extra.phone, email: lead?.email || extra.email, dob: addDays(T, -between(19 * 365, 42 * 365)), country: 'Kenya', nationality: 'Kenyan', destination: lead?.destination || extra.destination, service: svc,
        status: wpick([['Active', 12], ['On Hold', 1], ['Completed', 3], ['Prospect', 1]]), consultant: lead?.assigned_to || pick(consultants), comm_pref: pick(['WhatsApp', 'Phone', 'Email']),
        consent_status: R() > 0.08 ? 'Obtained' : 'Requested', consent_date: reg, agreement_signed: signed ? 'Yes' : 'No', agreement_date: signed ? addDays(reg, between(0, 4)) : '',
        ec_name: pick(first) + ' ' + pick(last), ec_phone: '+254 7' + between(10, 29) + ' ' + between(100, 999) + ' ' + between(100, 999), notes: '', last_review: ago(between(1, 45)),
      };
      if (lead) { lead.converted_client_id = cid; lead.converted_on = lead.last_contact; }
      D.clients.push(c); return c;
    };
    D.leads.filter(l => l.status === 'Converted').forEach(l => mkClient(l));
    for (let i = 0; i < 6; i++) { const svc = wpick(svcW); const n = name(); mkClient(null, { full_name: n, phone: '+254 7' + between(10, 29) + ' ' + between(100, 999) + ' ' + between(100, 999), email: n.toLowerCase().replace(' ', '.') + '@example.com', service: svc, destination: pick(svcDest[svc]) }); }
    D.clients.forEach(c => { if (c.status === 'Active' && R() > 0.8) c.status = 'Active'; });

    /* ---- Cases, payments, documents ---- */
    const stageByType = ['Intake', 'Eligibility Assessment', 'Consultation', 'Documents Pending', 'Documents Under Review', 'Employer/Institution Matching', 'Application Preparation', 'Submitted', 'Interview/Appointment', 'Decision Pending', 'Approved', 'Travel Preparation', 'Deployed/Travelled', 'Completed'];
    const typeOf = { 'Work Abroad': 'Work Abroad', 'Study Abroad': 'Study Abroad', 'Visa Consultancy': 'Visitor Visa', 'Travel & Tours': 'Travel Booking', 'Immigration Consultancy': 'Immigration', 'Business Services': 'Business Consultancy', 'Candidate Mobility Programme': 'Candidate Mobility', 'Document Assistance': 'Other' };
    const partnerFor = { 'Work Abroad': ['AGS-P-001', 'AGS-P-002'], 'Study Abroad': ['AGS-P-003', 'AGS-P-004', 'AGS-P-006'], 'Candidate Mobility Programme': ['AGS-P-005', 'AGS-P-009'], 'Travel & Tours': ['AGS-P-008'] };
    const cats = { 'Work Abroad': ['Housekeeping attendant', 'Security officer', 'Registered nurse', 'Hospitality server'], 'Study Abroad': ['BSc Business Management', 'MSc Data Analytics', 'Diploma in Nursing', 'MBA'], 'Visitor Visa': ['Tourist visa', 'Family visit visa'], 'Travel Booking': ['Return flight and hotel'], 'Immigration': ['Skilled migration assessment'], 'Business Consultancy': ['Company registration support'], 'Candidate Mobility': ['Warehouse operative', 'Care worker'], 'Other': ['Document attestation'] };
    const feeBase = { 'Work Abroad': 85000, 'Study Abroad': 120000, 'Visitor Visa': 35000, 'Travel Booking': 60000, 'Immigration': 150000, 'Business Consultancy': 70000, 'Candidate Mobility': 95000, 'Other': 15000 };
    let txn = 0;
    const addPay = (c, cs, type, ccy, due, received, dateOff, method, desc) => {
      const dt = addDays(cs.date_opened, dateOff);
      const p = { id: id('payments'), invoice_no: 'INV-' + (2701 + txn), receipt_no: received > 0 ? 'RCT-' + (5301 + txn) : '', date: dt > T ? T : dt, client_id: c.id, case_id: cs.id, description: desc, type, currency: ccy, due_amount: due, received, method: method || '', status: '', due_date: addDays(dt, 14), date_paid: received > 0 ? (dt > T ? T : dt) : '', refund: 0, recorded_by: 'AGS-S-06', verified: 'No', ref: method === 'M-Pesa' && received > 0 ? maskRef('Q' + pick(['RK', 'TL', 'MN', 'PB']) + between(10, 99) + 'XY' + between(10, 99) + 'Z') : '' };
      p.status = Calc.payStatus(p);
      /* about a third are recorded by the case consultant and wait for Finance; the rest are Finance entries, mostly verified */
      if (received > 0 && cs.consultant && R() < 0.34) { p.recorded_by = cs.consultant; p.verified = R() < 0.3 ? 'Yes' : 'No'; } else p.verified = received > 0 && R() > 0.15 ? 'Yes' : 'No';
      txn++; D.payments.push(p);
    };
    const docSet = ['National ID', 'Passport', 'CV/Resume', 'Academic Certificate', 'Photograph', 'Police Clearance', 'Consent Form'];
    D.clients.forEach((cl, idx) => {
      if (cl.status === 'Prospect') return;
      const nCases = cl.service === 'Business Services' ? 1 : (R() > 0.82 ? 2 : 1);
      for (let k = 0; k < nCases; k++) {
        const ct = k === 0 ? typeOf[cl.service] : pick(['Travel Booking', 'Visitor Visa']);
        const opened = addDays(cl.date_registered, between(0, 8)); const od = opened > T ? T : opened;
        const age = daysBetween(od, T);
        let si = Math.min(stageByType.length - 1, Math.floor(age / 9) + between(0, 2));
        if (cl.status === 'Completed') si = stageByType.length - 1;
        let stage = stageByType[si]; let outcome = 'Pending';
        if (['Approved', 'Travel Preparation', 'Deployed/Travelled'].includes(stage)) outcome = stage === 'Approved' ? 'Approved' : 'Approved';
        if (stage === 'Completed') outcome = 'Completed';
        if (R() > 0.93 && stage === 'Decision Pending') { stage = 'Refused'; outcome = 'Refused'; }
        const pl = partnerFor[cl.service]; const val = Math.round(feeBase[ct] * (0.8 + R() * 0.6) / 1000) * 1000;
        const open = outcome === 'Pending' && !['Refused'].includes(stage);
        const cs = {
          id: id('cases'), client_id: cl.id, case_type: ct, programme: ct === 'Study Abroad' ? 'Intake ' + pick(['Jan', 'May', 'Sep']) + ' ' + (new Date().getFullYear() + 1) : ct === 'Work Abroad' ? 'Overseas employment placement' : 'Standard service', destination: cl.destination, partner_id: k === 0 && pl ? pick(pl) : '',
          category: pick(cats[ct] || ['General']), consultant: cl.consultant, date_opened: od, stage, stage_updated: ago(between(0, Math.min(age, 25))), target_submission: addDays(od, between(20, 50)), actual_submission: si >= 7 ? addDays(od, between(20, 45)) : '',
          appointment: stage === 'Interview/Appointment' ? ahead(between(2, 14)) : '', decision_date: ['Approved', 'Travel Preparation', 'Deployed/Travelled', 'Completed', 'Refused'].includes(stage) ? ago(between(3, 30)) : '', outcome,
          exp_travel: si >= 10 ? ahead(between(10, 90)) : '', act_travel: si >= 12 ? ago(between(1, 20)) : '', value: val, value_ccy: 'KES',
          next_action: open ? pick(['Request missing documents', 'Prepare application pack', 'Confirm interview slot', 'Review employer feedback', 'Send invoice for next instalment', 'Book visa appointment']) : '', next_due: open ? ahead(between(-5, 16)) : '', risk: open && R() > 0.8 ? pick(['Passport validity under 6 months', 'Awaiting employer response', 'Funds evidence incomplete']) : '', notes: '', last_updated: ago(between(0, 12)),
        };
        D.cases.push(cs);
        /* Payments for this case */
        const ccy = ct === 'Travel Booking' && R() > 0.5 ? 'USD' : 'KES';
        const amt = ccy === 'USD' ? Math.round(val / 129 / 10) * 10 : val;
        const consult = ccy === 'USD' ? 20 : 3000;
        addPay(cl, cs, 'Consultation Fee', ccy, consult, consult, 0, pick(['M-Pesa', 'Cash', 'M-Pesa']), 'Initial consultation');
        const part1 = Math.round(amt * 0.5 / 100) * 100;
        const paidFirst = age > 8 || R() > 0.4;
        addPay(cl, cs, 'Service Fee', ccy, part1, paidFirst ? part1 : 0, between(2, 10), pick(['M-Pesa', 'Bank Transfer']), 'Service fee, first instalment');
        if (age > 22 && si >= 6) { const part2 = amt - part1 - consult; const got = R() > 0.45 ? part2 : Math.round(part2 * 0.4 / 100) * 100; addPay(cl, cs, 'Service Fee', ccy, part2, got, between(20, 40), pick(['Bank Transfer', 'M-Pesa']), 'Service fee, final instalment'); }
        if (ct === 'Work Abroad' || ct === 'Candidate Mobility') { const ccy2 = pick(['AED', 'USD', 'EUR']); const due = ccy2 === 'AED' ? 1800 : 450; addPay(cl, cs, 'Employer/Partner Cost', ccy2, due, si >= 8 ? due : 0, between(25, 45), 'Bank Transfer', 'Partner processing fee'); }
        if (ct === 'Study Abroad') addPay(cl, cs, 'Application Fee', 'GBP', 120, si >= 6 ? 120 : 0, between(12, 24), 'Card', 'University application fee');
        /* Documents */
        docSet.slice(0, between(4, 7)).forEach((dt, di) => {
          const st = si >= 4 ? wpick([['Verified', 6], ['Received', 2], ['Under Review', 1]]) : wpick([['Requested', 3], ['Received', 3], ['Verified', 2]]);
          const got = st !== 'Requested';
          D.docs.push({ id: id('docs'), client_id: cl.id, case_id: cs.id, type: dt, description: dt === 'Academic Certificate' ? 'Highest qualification' : '', requested: addDays(od, 1), received: got ? addDays(od, between(2, 14)) : '', expiry: dt === 'Passport' ? addDays(T, between(-20, 900)) : dt === 'Police Clearance' ? addDays(T, between(-30, 150)) : '', status: st, verified_by: st === 'Verified' ? 'AGS-S-07' : '', verified_on: st === 'Verified' ? ago(between(1, 20)) : '', storage_ref: got ? 'DMS/' + cl.id + '/' + dt.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() + '-' + pad(between(1, 99)) : '', shared_with: st === 'Verified' && cs.partner_id ? 'Partner submission' : '', consent: got ? (R() > 0.1 ? 'Yes' : 'No') : 'No', notes: '' });
        });
        const pd = D.docs.filter(d => d.client_id === cl.id && d.type === 'Passport').pop(); if (pd && pd.expiry < T) pd.status = 'Expired';
      }
    });
    D.docs.forEach(d => { if (d.expiry && d.expiry < T && d.status !== 'Expired') d.status = 'Expired'; });

    /* ---- Tasks ---- */
    const taskTitles = { leads: [['Call', 'Call to qualify enquiry'], ['WhatsApp', 'Send brochure and price guide'], ['Meeting', 'Hold consultation meeting'], ['Email', 'Send quotation']], cases: [['Document Follow-up', 'Chase outstanding documents'], ['Application Action', 'Submit application'], ['Employer Follow-up', 'Confirm employer decision'], ['Payment Follow-up', 'Remind client of instalment'], ['Internal Review', 'Quality check application pack']] };
    D.leads.filter(l => LIVE_LEAD(l.status)).slice(0, 14).forEach(l => { const [type, title] = pick(taskTitles.leads); const status = wpick([['Not Started', 4], ['In Progress', 3], ['Waiting on Client', 2]]); D.tasks.push({ id: id('tasks'), related_id: l.id, title, type, assigned_to: l.assigned_to, created: ago(between(1, 14)), due: l.next_followup || ahead(2), priority: l.priority, status, completed: '', party: l.full_name, outcome: '', escalate: 'No', notes: '' }); });
    D.cases.filter(c => Calc.isOpenCase(c)).forEach(c => { const [type, title] = pick(taskTitles.cases); const status = wpick([['Not Started', 3], ['In Progress', 4], ['Waiting on Client', 2], ['Waiting on Third Party', 2]]); D.tasks.push({ id: id('tasks'), related_id: c.id, title, type, assigned_to: c.consultant, created: ago(between(1, 20)), due: c.next_due || ahead(3), priority: wpick([['High', 3], ['Medium', 5], ['Low', 2]]), status, completed: '', party: Repo.get ? '' : '', outcome: '', escalate: R() > 0.9 ? 'Yes' : 'No', notes: '' }); });
    for (let i = 0; i < 8; i++) { const c = pick(D.cases); const [type, title] = pick(taskTitles.cases); D.tasks.push({ id: id('tasks'), related_id: c.id, title, type, assigned_to: c.consultant, created: ago(between(20, 40)), due: ago(between(8, 30)), priority: 'Medium', status: 'Completed', completed: ago(between(1, 8)), party: '', outcome: 'Done', escalate: 'No', notes: '' }); }
    D.tasks.push({ id: id('tasks'), related_id: '', title: 'Monthly reconciliation of M-Pesa receipts with finance records', type: 'Internal Review', assigned_to: 'AGS-S-06', created: ago(5), due: ahead(4), priority: 'High', status: 'In Progress', completed: '', party: 'Finance', outcome: '', escalate: 'No', notes: '' });

    /* ---- Communication log ---- */
    const subjects = ['Initial enquiry call', 'Consultation follow-up', 'Documents checklist sent', 'Invoice and payment details shared', 'Interview preparation call', 'Status update to client', 'Employer feedback relayed'];
    for (let i = 0; i < 38; i++) {
      const pool = i % 2 ? D.cases : D.leads; const rec = pick(pool); const isCase = !!rec.client_id;
      const cl = isCase ? D.clients.find(c => c.id === rec.client_id) : null; const who = isCase ? cl.full_name : rec.full_name;
      const fu = R() > 0.7;
      D.comms.push({ id: id('comms'), at: addDays(T, -between(0, 60)) + 'T' + pad(between(8, 17)) + ':' + pick(['00', '15', '30', '45']), related_id: rec.id, party: who, channel: pick(['Phone', 'WhatsApp', 'WhatsApp', 'Email', 'In Person', 'Video Call']), direction: pick(['Inbound', 'Outbound', 'Outbound']), staff: isCase ? rec.consultant : rec.assigned_to, subject: pick(subjects), summary: pick(['Client confirmed details and asked about timelines.', 'Explained the fee structure and next steps. Client will revert.', 'Checked document status and agreed a date for the missing items.', 'Shared an update on the application and answered questions.']), commitment: R() > 0.5 ? pick(['Send checklist by end of day', 'Call back on Friday', 'Share invoice today']) : '', followup: fu ? 'Yes' : 'No', followup_date: fu ? ahead(between(-3, 10)) : '', consent_notes: R() > 0.8 ? 'Client agreed to share CV with partner.' : '', link: '' });
    }
    D.comms.sort((a, b) => a.at.localeCompare(b.at)).forEach((c, i) => { c.id = SCHEMA.comms.prefix + pad(i + 1, SCHEMA.comms.pad); });

    return D;
  }
  return { build };
})();
