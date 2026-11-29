// Shared by the settings page (to build the profile form) and the page filler (to match fields).
// Loaded as a classic script: everything hangs off one global.
var GF = globalThis.GF || {};
globalThis.GF = GF;

const YES_NO = ["", "Yes", "No"];

// Profile layout. `list: n` sections start with n entries (Education #1, #2, ...).
GF.SECTIONS = [
  { id: "personal", title: "Personal", fields: [
    { k: "first_name", label: "First / given name", hint: "Exactly as on your passport" },
    { k: "middle_name", label: "Middle name" },
    { k: "last_name", label: "Last / family name", hint: "Exactly as on your passport" },
    { k: "preferred_name", label: "Preferred name" },
    { k: "former_names", label: "Former / other names" },
    { k: "date_of_birth", label: "Date of birth", type: "date" },
    { k: "sex", label: "Sex (as on passport)", options: ["", "Female", "Male", "X"] },
    { k: "pronouns", label: "Pronouns" },
  ] },
  { id: "contact", title: "Contact", fields: [
    { k: "email", label: "Email", type: "email" },
    { k: "alternate_email", label: "Alternate email", type: "email" },
    { k: "linkedin", label: "LinkedIn profile URL", type: "url" },
    { k: "phone", label: "Phone", type: "tel", hint: "With country code, e.g. +91 98…" },
  ] },
  { id: "address", title: "Permanent address", fields: [
    { k: "line1", label: "Address line 1" },
    { k: "line2", label: "Address line 2" },
    { k: "city", label: "City" },
    { k: "state", label: "State / province" },
    { k: "postal_code", label: "Postal / PIN code" },
    { k: "country", label: "Country" },
  ] },
  { id: "current_address", title: "Current / mailing address", hint: "Where you currently live and receive mail, such as your US address. Kept separate from your permanent address.", fields: [
    { k: "line1", label: "Address line 1" },
    { k: "line2", label: "Address line 2" },
    { k: "city", label: "City" },
    { k: "state", label: "State / province" },
    { k: "postal_code", label: "Postal / ZIP code" },
    { k: "country", label: "Country" },
  ] },
  { id: "citizenship", title: "Citizenship", fields: [
    { k: "country_of_citizenship", label: "Primary country of citizenship" },
    { k: "dual_citizenship", label: "Do you hold dual citizenship?", options: YES_NO },
    { k: "second_country_of_citizenship", label: "Second country of citizenship" },
    { k: "country_of_birth", label: "Country of birth" },
    { k: "city_of_birth", label: "City of birth" },
    { k: "us_citizen", label: "U.S. citizen?", options: YES_NO },
    { k: "us_permanent_resident", label: "U.S. permanent resident?", options: YES_NO },
    { k: "visa_required", label: "Need a U.S. visa to study?", options: YES_NO },
    { k: "visa_type", label: "Visa type", hint: "e.g. F-1" },
    { k: "passport_number", label: "Passport number" },
    { k: "passport_expiry", label: "Passport expiry", type: "date" },
  ] },
  { id: "education", title: "Education", list: 3, hint: "#1 = most recent", fields: [
    { k: "institution", label: "Institution" },
    { k: "school_code", label: "Application school code", hint: "Use the code type the portal asks for. FAFSA, CEEB and ETS codes may differ." },
    { k: "credits", label: "Earned credits for this portal", hint: "Verify whether it wants course units or semester hours." },
    { k: "ects_credits", label: "ECTS credits earned", hint: "Enter the earned ECTS total documented for this qualification." },
    { k: "degree_class", label: "Degree classification", hint: "As awarded, for example First Class Honours." },
    { k: "instruction_language", label: "Language of instruction" },
    { k: "recalculated_gpa", label: "Recalculated GPA (if required)", hint: "Only enter a value you calculated as directed by the school." },
    { k: "city", label: "City" },
    { k: "country", label: "Country" },
    { k: "state", label: "State / province" },
    { k: "degree", label: "Degree", hint: "e.g. B.Tech" },
    { k: "major", label: "Major / field" },
    { k: "minor", label: "Academic minor" },
    { k: "start_date", label: "Start date", type: "date", allowMonth: true },
    { k: "end_date", label: "End / expected date", type: "date", allowMonth: true },
    { k: "gpa", label: "GPA", hint: "Exactly as on your transcript — never converted" },
    { k: "gpa_scale", label: "GPA scale", hint: "e.g. 10" },
  ] },
  { id: "application", title: "Application answers", fields: [
    { k: "reu", label: "Formal REU program name and location", hint: "Leave blank if you did not participate in a formal REU." },
    { k: "academic_discipline", label: "Academic disciplinary history / pending action", options: YES_NO, hint: "Select No to use it as your suggested answer. You review it on each page." },
    { k: "auto_academic_no", label: "Automatically fill my saved No on academic discipline questions?", options: YES_NO, hint: "Off until you select Yes. Also requires automatic filling to be on." },
    { k: "english_waiver", label: "English test not required for this application?", options: YES_NO, hint: "Confirm this program’s policy before using this answer." },
    { k: "columbia_undergrad", label: "Columbia Engineering: Undergraduate degree in a listed country?", options: YES_NO },
    { k: "columbia_transfer", label: "Columbia Engineering: Transfer or joint degree from outside the listed countries?", options: YES_NO },
    { k: "columbia_masters", label: "Columbia Engineering: Master’s degree in a listed country?", options: YES_NO },
    { k: "full_time_months", label: "Months of post-college full-time work by enrollment", hint: "Depends on your planned start term. Review for each application." },
  ] },
  { id: "funding", title: "Funding", fields: [
    { k: "external_funding", label: "External fellowships, scholarships or aid you are applying for", type: "textarea" },
    { k: "nsf_grfp_applied", label: "Applied for the NSF Graduate Research Fellowship?", options: YES_NO },
    { k: "scholarship_sponsor", label: "Scholarship sponsor(s) of awards received", hint: "For reference when selecting sponsor checkboxes." },
  ] },
  { id: "tests", title: "Test scores", fields: [
    { k: "gre_verbal", label: "GRE verbal" },
    { k: "gre_quant", label: "GRE quantitative" },
    { k: "gre_writing", label: "GRE analytical writing" },
    { k: "gre_date", label: "GRE test date", type: "date" },
    { k: "toefl_total", label: "TOEFL total" },
    { k: "toefl_reading", label: "TOEFL reading" },
    { k: "toefl_listening", label: "TOEFL listening" },
    { k: "toefl_speaking", label: "TOEFL speaking" },
    { k: "toefl_writing", label: "TOEFL writing" },
    { k: "toefl_date", label: "TOEFL test date", type: "date" },
    { k: "ielts_overall", label: "IELTS overall" },
    { k: "ielts_listening", label: "IELTS listening band" },
    { k: "ielts_reading", label: "IELTS reading band" },
    { k: "ielts_writing", label: "IELTS writing band" },
    { k: "ielts_speaking", label: "IELTS speaking band" },
    { k: "ielts_date", label: "IELTS test date", type: "date" },
    { k: "duolingo_score", label: "Duolingo score" },
    { k: "duolingo_date", label: "Duolingo test date", type: "date" },
  ] },
  { id: "employment", title: "Work experience", list: 3, fields: [
    { k: "employer", label: "Employer" },
    { k: "title", label: "Job title" },
    { k: "website", label: "Employer website", type: "url" },
    { k: "description", label: "Responsibilities / accomplishments", type: "textarea" },
    { k: "city", label: "City" },
    { k: "country", label: "Country" },
    { k: "start_date", label: "Start date", type: "date", allowMonth: true },
    { k: "end_date", label: "End date", type: "date", allowMonth: true },
  ] },
  { id: "research", title: "Research experience", list: 1, fields: [
    { k: "project", label: "Project title" },
    { k: "institution", label: "Institution / lab" },
    { k: "mentor", label: "Research supervisor / mentor" },
    { k: "start_date", label: "Start date", type: "date", allowMonth: true },
    { k: "end_date", label: "End date", type: "date", allowMonth: true },
    { k: "description", label: "Research description", type: "textarea" },
  ] },
  { id: "publications", title: "Publications", list: 6, hint: "Papers, conference talks, posters, preprints", fields: [
    { k: "title", label: "Title of the paper" },
    { k: "venue", label: "Conference / journal title" },
    { k: "date", label: "Publication date", type: "date", allowMonth: true },
    { k: "type", label: "Type", options: ["", "Conference paper", "Journal article", "Preprint", "Poster", "Book chapter", "Thesis", "Patent", "Other"] },
    { k: "authors", label: "Authors", hint: "As listed on the paper" },
    { k: "doi", label: "DOI / link" },
    { k: "status", label: "Status", options: ["", "Published", "Accepted", "Under review", "In preparation"] },
  ] },
  { id: "recommenders", title: "Recommenders", list: 4, fields: [
    { k: "prefix", label: "Prefix", options: ["", "Dr.", "Prof.", "Mr.", "Ms.", "Mrs."] },
    { k: "first_name", label: "First name" },
    { k: "last_name", label: "Last name" },
    { k: "title", label: "Title / position" },
    { k: "institution", label: "Institution" },
    { k: "email", label: "Email", type: "email" },
    { k: "phone", label: "Phone", type: "tel" },
    { k: "relationship", label: "Relationship to you" },
    { k: "address_line1", label: "Business address line 1" },
    { k: "address_line2", label: "Business address line 2" },
    { k: "city", label: "City" },
    { k: "state", label: "State / province" },
    { k: "postal_code", label: "Postal code" },
    { k: "country", label: "Country" },
  ] },
];

// Never filled. The panel lists them for you to answer yourself.
GF.MANUAL = [
  [/password|passcode|\bpin\b(?!\s*code)|security question/i, "password / account security"],
  [/captcha|not a robot/i, "CAPTCHA"],
  [/social security|\bssn\b/i, "U.S. Social Security Number"],
  [/\brace\b|ethnic|hispanic|latin[oa]/i, "race / ethnicity (voluntary)"],
  [/disabilit/i, "disability status"],
  [/veteran|military/i, "military / veteran status"],
  [/sexual orientation|gender identity|transgender/i, "voluntary demographic"],
  [/criminal|convicted|felony|misdemeanou?r|disciplin|expelled|suspended|probation/i, "conduct / legal history"],
  [/signature|\bsign\b|certif|attest|i agree|i affirm|i understand|acknowledg|consent|terms (and|of)|privacy policy/i, "agreement / certification"],
  [/waive (my|the|your)? ?right|right to (view|access|see)|ferpa/i, "waiving your right to see the letter (your decision)"],
  [/\bfees?\b|payment|credit card|card number|cvv|waiver/i, "payment / fee waiver"],
];

// Buttons blocked by the guard on pages where the panel is open.
GF.SUBMIT_LIKE = /submit|\bpay\b|payment|certify|finali[sz]e|sign and|\bsend\b|\binvite\b/i;

// [profile key, label pattern, confidence]. First match wins, so specific rules go first.
// Patterns are tested against "<section> <label>", where <section> comes from the heading above the
// field ("recommender", "education", "employment", "address", "citizenship" or nothing). So
// "First Name" under a "Recommender 2" heading is tested as "recommender first name".
// "*" is the list entry: taken from the heading's number when there is one ("Recommender 2" → #2),
// otherwise the entry picked in the panel. "low" confidence rows are never filled without your tick.
const REC = "(recommend|referee|reference|evaluator|letter writer)";
const EDU = "(education|institution|college|universit|school)";
const EMP = "(employment|employer|work|job|company)";
const rx = (s, f = "i") => new RegExp(s, f);
GF.RULES = [
  ["publications.*.type", /^publication .*\btype\b|publication type|type of (publication|paper|output)/i, "high"],
  ["publications.*.date", /^publication .*\b(date|year|month|published on)\b|publication date|date of publication|date published|year of publication/i, "high"],
  ["publications.*.venue", /^publication .*(conference|journal|venue|proceedings|published in|publisher|source|event)|conference (title|name)|journal (title|name)|name of (the )?(conference|journal)|venue/i, "high"],
  ["publications.*.authors", /^publication .*\bauthors?\b|author list|co-?authors/i, "high"],
  ["publications.*.doi", /^publication .*(doi|url|link)|\bdoi\b/i, "high"],
  ["publications.*.status", /^publication .*status|publication status/i, "high"],
  ["publications.*.title", /^publication .*\btitle\b|title of (the )?(paper|publication|article|talk|poster)|(paper|publication|article) title/i, "high"],
  ["recommenders.*.first_name", rx(`${REC}.*(first|given)|(first|given).*${REC}`), "high"],
  ["recommenders.*.last_name", rx(`${REC}.*(last|family|sur)|(last|family).*${REC}`), "high"],
  ["recommenders.*.email", rx(`${REC}.*e-?mail`), "high"],
  ["recommenders.*.phone", rx(`${REC}.*(phone|mobile|telephone|contact (number|no))`), "high"],
  ["recommenders.*.institution", rx(`${REC}.*(institution|organi[sz]ation|employer|affiliation|universit|company)`), "high"],
  ["recommenders.*.title", rx(`${REC}.*(title|position|designation|rank)`), "high"],
  ["recommenders.*.relationship", /relationship/i, "high"],
  ["recommenders.*.prefix", rx(`^${REC}?\\w* ?(prefix|salutation|honorific)$`), "low"],
  ["recommenders.*.address_line2", rx(`${REC}.*(address|street).*(\\b2\\b|line 2|two)`), "high"],
  ["recommenders.*.address_line1", rx(`${REC}.*(address|street)`), "high"],
  ["recommenders.*.city", rx(`${REC}.*(\\bcity\\b|\\btown\\b)`), "high"],
  ["recommenders.*.state", rx(`${REC}.*(\\bstate\\b|province|region)`), "high"],
  ["recommenders.*.postal_code", rx(`${REC}.*(postal|\\bzip\\b|pin ?code)`), "high"],
  ["recommenders.*.country", rx(`${REC}.*country`), "high"],
  ["recommenders.*.full_name", rx(`${REC}.*\\bname\\b`), "low"],

  ["tests.gre_verbal", /gre.*verbal/i, "high"],
  ["tests.gre_quant", /gre.*quant/i, "high"],
  ["tests.gre_writing", /gre.*(analytical|writing)/i, "high"],
  ["tests.gre_date", /gre.*date/i, "high"],
  ["tests.toefl_total", /toefl.*(total|overall)/i, "high"],
  ["tests.toefl_reading", /toefl.*reading/i, "high"],
  ["tests.toefl_listening", /toefl.*listening/i, "high"],
  ["tests.toefl_speaking", /toefl.*speaking/i, "high"],
  ["tests.toefl_writing", /toefl.*writing/i, "high"],
  ["tests.toefl_date", /toefl.*date/i, "high"],
  ["tests.ielts_listening", /\bielts\b.*\blistening\b/i, "high"],
  ["tests.ielts_reading", /\bielts\b.*\breading\b/i, "high"],
  ["tests.ielts_writing", /\bielts\b.*\bwriting\b/i, "high"],
  ["tests.ielts_speaking", /\bielts\b.*\bspeaking\b/i, "high"],
  ["tests.ielts_overall", /\bielts\b.*\b(overall|total)\b/i, "high"],
  ["tests.ielts_date", /ielts.*date/i, "high"],
  ["tests.duolingo_score", /duolingo.*score/i, "high"],
  ["tests.duolingo_date", /duolingo.*date/i, "high"],

  ["citizenship.dual_citizenship", /\b(?:do you|have you|are you)\b.*\b(?:dual|multiple|more than one|two)\b.*\b(?:citizenships?|nationalit(?:y|ies)|citizens?)\b|\b(?:dual|multiple) (?:citizenship|nationality)(?:\s*\?|$)/i, "low"],
  ["citizenship.second_country_of_citizenship", /\b(?:second|secondary|additional|other) (?:country of )?(?:citizenship|nationality|citizen country)\b|\b(?:citizenship|nationality|country of citizenship)\s*(?:#\s*)?2\b|\b(?:citizenship|nationality) (?:second|secondary|additional|other)\b/i, "low"],

  ["research.*.start_date", /^research .*\b(start|from|begin)\b/i, "high"],
  ["research.*.end_date", /^research .*\b(end|to|until)\b.*\bdate\b|^research (?:end|until|to)(?: date)?$/i, "high"],
  ["research.*.mentor", /^research .*\b(supervisor|mentor|advisor|adviser|principal investigator)\b/i, "high"],
  ["research.*.institution", /^research .*\b(institution|organization|organisation|laboratory|lab name|university)\b/i, "high"],
  ["research.*.project", /^research .*\b(project title|project name|title of project|title|name of research project)\b/i, "high"],
  ["research.*.description", /^research .*\b(description|summary)\b|\bdescribe your (?:previous |prior )?research experience\b/i, "low"],
  ["contact.linkedin", /\blinked\s?in\b/i, "high"],
  ["application.reu", /\bresearch experiences? for undergraduates\b|\breu\b.*\b(program|experience|participat)/i, "low"],
  ["application.full_time_months", /\bmonths\b.*\bpost[\s-]college\b.*\bfull[\s-]time\b/i, "low"],
  ["funding.nsf_grfp_applied", /\b(?:applied|apply)\b.*(?:national science foundation|\bnsf\b).*(?:graduate research fellowship|grfp)/i, "low"],
  ["funding.external_funding", /\b(?:external|non[-\s]columbia|outside)\b.*\b(?:fellowships?|scholarships?|aid|funding)\b/i, "low"],
  ["employment.*.website", /^(?:employment (?:organi[sz]ation(?:'s)? )?|(?:employment )?(?:employer|company)(?:'s)? )(?:web\s?site|web address|url)\b/i, "high"],
  ["employment.*.description", /^employment .*\b(description|responsibilities|duties|accomplishments)\b|\b(?:job description|job responsibilities)\b/i, "low"],
  ["employment.*.start_date", rx(`^${EMP}.*(start|from|begin)`), "high"],
  ["employment.*.end_date", rx(`^${EMP}.*(\\bend\\b|\\bto\\b|until)`), "high"],
  ["employment.*.city", rx(`^${EMP}.*(\\bcity\\b|\\btown\\b)`), "high"],
  ["employment.*.country", rx(`^${EMP}.*country`), "high"],
  ["employment.*.employer", /employer|company|organi[sz]ation( name)?$|^employment .*\bname\b/i, "high"],
  ["employment.*.title", /job title|\bposition\b|\brole\b|designation|^employment .*\btitle\b/i, "high"],

  ["education.*.school_code", /\bundergraduate (?:school|institution|college) code\b/i, "low"],
  ["education.*.ects_credits", /^(?:education )?(?:(?:total |number of )?ects(?: credits| points)?(?: earned| completed| obtained)?|(?:total )?(?:earned|completed) ects(?: credits| points)?)$/i, "low"],
  ["education.*.degree_class", /^(?:education )?(?:degree classification|class of degree|degree class|classification of (?:the )?degree)$/i, "high"],
  ["education.*.instruction_language", /^(?:education )?(?:(?:main |primary )?(?:language|medium) of instruction|language of teaching)$/i, "high"],
  ["education.*.credits", /^(?:education )?(?:credit hours(?:\s*\/\s*points)?|credit points|earned credits|total credits earned|semester credit hours)$/i, "low"],
  ["education.*.recalculated_gpa", /\b(?:recalculated|converted|normalized) gpa\b/i, "low"],
  ["education.*.gpa", /\b(?:gpa|grade point average) on (?:a |the )?4(?:\.0+)? scale\b/i, "high"],
  ["education.*.country", /\bcountry of (?:the )?undergraduate (?:institution|school|college)\b/i, "high"],
  ["education.*.has_degree", rx(`^${EDU}.*((receive|receiving|earn|earned|awarded|conferr|complet)\\w*.*\\bdegree\\b|\\bdegree\\b.*(received|awarded|conferred|expected|completed))`), "high"],
  ["education.*.degree", rx(`^${EDU}.*(level of study|degree level|level of (education|degree)|type of degree|degree type|program level)`), "high"],
  ["education.*.start_date", rx(`^${EDU}.*(start|from|begin|entr(y|ance)|attended from)`), "high"],
  ["education.*.end_date", rx(`^${EDU}.*(\\bend\\b|\\bto\\b|until|\\bgraduat|completion|conferr|award)`), "high"],
  ["education.*.city", rx(`^${EDU}.*(\\bcity\\b|\\btown\\b)`), "high"],
  ["education.*.state", rx(`^${EDU}.*(\\bstate\\b|province|region)`), "high"],
  ["education.*.country", rx(`^${EDU}.*country`), "high"],
  ["education.*.institution", /institution|university|college|school name|name of (the )?school|^education .*\bname\b/i, "high"],
  ["education.*.minor", /^(?:education )?(?:(?:academic|undergraduate|college|secondary) )?minor(?: field(?: of study)?)?$/i, "high"],
  ["education.*.major", /major|field of study|discipline|concentration|specialization|branch/i, "high"],
  ["education.*.degree", /^education .*(degree|qualification)( (earned|received|type|awarded|name|title))?$/i, "high"],
  ["education.*.degree", /degree (earned|received|type|awarded|name|title)|^(education )?degree$|qualification/i, "low"],
  ["education.*.gpa_scale", /gpa.*scale|grading scale|\bscale\b|out of|maximum (gpa|grade)/i, "high"],
  ["education.*.gpa", /\bgpa\b|grade point|\bcgpa\b|cumulative average|percentage|marks obtained/i, "high"],

  ["citizenship.passport_expiry", /passport.*(expir|valid until|validity)/i, "high"],
  ["citizenship.passport_number", /passport (number|no\.?|#)|^passport$/i, "high"],
  ["personal.middle_name", /middle/i, "high"],
  ["personal.preferred_name", /preferred|nick ?name|chosen name|known as/i, "high"],
  ["personal.former_names", /former|previous name|other names|maiden|alias/i, "high"],
  ["personal.first_name", /first name|given name|forename|christian name|first\/given|^(\w+ )?first$/i, "high"],
  ["personal.last_name", /last name|family name|surname|sur name|last\/family|family\/last|^(\w+ )?last$/i, "high"],
  ["personal.full_name", /full (legal )?name|legal name|^(\w+ )?name$|^your name|name of (the )?(participant|applicant|student|candidate)|(participant|applicant|student|candidate)'?s? name/i, "low"],
  ["personal.date_of_birth", /birth ?date|date of birth|\bd\.?o\.?b\b|^birthday|born on|birth day/i, "high"],
  ["citizenship.city_of_birth", /city of birth|birth ?city|place of birth/i, "high"],
  ["citizenship.country_of_birth", /country of birth|birth ?country/i, "high"],
  ["personal.pronouns", /pronoun/i, "high"],
  ["personal.sex", /^sex$|legal sex|\bgender\b/i, "low"],

  ["citizenship.us_permanent_resident", /permanent resident|green card/i, "high"],
  ["citizenship.us_citizen", /u\.?\s?s\.? citizen/i, "high"],
  ["citizenship.country_of_citizenship", /country of citizen|nationality|^citizenship (country|citizenship)( \(.*\))?$/i, "high"],
  ["citizenship.country_of_citizenship", /citizenship/i, "low"],
  ["citizenship.visa_type", /visa type|type of visa/i, "low"],
  ["citizenship.visa_required", /visa/i, "low"],

  ["contact.alternate_email", /(alternate|secondary|other) e-?mail/i, "high"],
  ["contact.email", /e-?mail/i, "high"],
  ["contact.phone", /phone|mobile|\bcell\b|telephone|contact (number|no)|whats ?app|country ?code|dial(ing)? code|calling code|\bisd\b/i, "high"],
  // line 2 before line 1: "Street Address Line 2" also matches the line-1 pattern
  ["address.line2", /(address|street).*(\b2\b|line 2|two)|\bapt\b|suite/i, "high"],
  ["address.line1", /(address|street).*(\b1\b|line 1|one)|^street|^(\w+ )?street( address)?$|^(\w+ )?address$|(permanent|mailing|home|current|residential) address/i, "high"],
  ["address.postal_code", /postal|\bzip\b|pin ?code/i, "high"],
  ["address.city", /^address .*(\bcity\b|\btown\b)|(current|home|residential) city/i, "high"],
  ["address.state", /^address .*(\bstate\b|province|region)/i, "high"],
  ["address.country", /^address .*country|country of (residence|domicile)|residence country|current country/i, "high"],
  ["address.city", /\bcity\b|\btown\b/i, "low"],
  ["address.state", /\bstate\b|province|region/i, "low"],
  ["address.country", /country/i, "low"],

  // Bare dates only make sense for the list entry chosen in the panel.
  ["*.start_date", /\b(start(?:ing)?|begin(?:ning)?|from)\b.*\b(date|month|year)\b|\bdate\b.*\b(start|began|from)\b|attended from|^(dates? )?from$/i, "low"],
  ["*.end_date", /\b(end(?:ing)?|until|to)\b.*\b(date|month|year)\b|\bdate\b.*\b(end|ended|to|until)\b|graduation date|date of graduation|completion date|date (conferred|awarded)|attended to|^(dates? )?to$/i, "low"],
];

// Questions about someone else: never answered with your details.
GF.OTHER_PERSON = /emergency|parent|guardian|father|mother|next of kin|spouse|partner'?s|sibling|brother|sister|sponsor|dependent/i;

// Section headings above fields: which part of your details they are about.
GF.HEADINGS = [
  ["other", /emergency|parent|guardian|father|mother|family (information|details|background)|next of kin|spouse|sponsor|financial support/i, "other person"],
  ["recommenders", /recommend|referee|reference|evaluator|letter writer/i, "recommender"],
  ["cv", /^(?:resume|résumé|cv|resume\/cv|curriculum vitae)$/i, "cv"],
  ["publications", /publication|\bpapers?\b|research output|conference|journal|presentations?|preprint|poster/i, "publication"],
  ["research", /research experience|research history|research project|research activities/i, "research"],
  ["education", /education|academic (history|record|background)|institution|colleges?( attended)?$|universit(y|ies)( attended)?$|schools? attended|prior degree/i, "education"],
  ["employment", /employment|work experience|professional experience|\bjob\b|employer/i, "employment"],
  ["citizenship", /citizenship|nationality|immigration|visa/i, "citizenship"],
  ["address", /permanent address|legal address/i, "permanent address"],
  ["current_address", /(current|mailing|correspondence|residential) address|address.*(current|mailing|correspondence|residential)|residence/i, "current address"],
  ["address", /address|contact information/i, "address"],
];

// School-level entries (not post-secondary): "Add Institution" style forms never mean these.
GF.SCHOOL_LEVEL = /\bclass\b|grade \d|\bxii\b|12th|10th|high school|higher secondary|senior secondary|\bsecondary\b|cbse|icse|\bisc\b|\bssc\b|\bhsc\b|a-?levels?|o-?levels?|matric/i;

// Details that are built from others, offered when a form asks for a whole name at once.
GF.DERIVED = {
  full_name: { label: "Full name (first middle last)", from: ["first_name", "middle_name", "last_name"] },
  has_degree: { label: "Received / will receive a degree (Yes when a degree is saved)", yesIf: "degree" },
};

// Upload fields: the panel tells you which document is wanted; you attach it yourself.
GF.DOCS = [
  [/\bcv\b|resume|résumé|curriculum vitae/i, "CV / résumé"],
  [/statement of purpose|\bsop\b|purpose/i, "Statement of purpose"],
  [/personal (history|statement)|diversity/i, "Personal history statement"],
  [/transcript|mark ?sheet/i, "Transcript"],
  [/writing sample/i, "Writing sample"],
];

// Fields where a wrong value has legal or immigration consequences: always flagged.
GF.ALWAYS_CHECK = new Set([
  "personal.sex", "personal.date_of_birth", "personal.full_name", "citizenship.country_of_citizenship",
  "citizenship.dual_citizenship", "citizenship.second_country_of_citizenship",
  "citizenship.visa_type", "citizenship.visa_required", "citizenship.us_citizen",
  "citizenship.us_permanent_resident", "citizenship.passport_number", "citizenship.passport_expiry",
]);

GF.LIST_SECTIONS = GF.SECTIONS.filter(s => s.list).map(s => s.id);

GF.blankEntry = section => Object.fromEntries(section.fields.map(field => [field.k, ""]));

GF.emptyProfile = function () {
  const p = {};
  for (const s of GF.SECTIONS) {
    const blank = () => GF.blankEntry(s);
    p[s.id] = s.list ? Array.from({ length: s.list }, blank) : blank();
  }
  return p;
};
