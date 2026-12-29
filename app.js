"use strict";
/* Anvi Hospital — public page + Supabase staff dashboard.
   Config placeholder ho to DEMO mode (localStorage), warna asal Supabase. */
const CFG = window.APP_CONFIG || {};
const CONFIGURED = CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes("YOUR-PROJECT")
  && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.includes("YOUR_");
/* Supabase library page ko roke bina peeche se load hoti hai.
   CDN slow/fail ho to bhi public page aur bhasha turant chalti hai;
   library aate hi database wala hissa apne aap chalu ho jata hai. */
let sb = null;
const sbWaiters = [];
function whenSb(cb) { if (sb) cb(); else sbWaiters.push(cb); }
let resolveSbReady;
const sbReady = new Promise((r) => { resolveSbReady = r; });
function loadSupabase() {
  if (!CONFIGURED) { resolveSbReady(null); return; }
  if (window.supabase) {
    sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    resolveSbReady(sb); return;
  }
  let settled = false;
  const settle = () => { if (!settled) { settled = true; resolveSbReady(sb); } };
  const timer = setTimeout(settle, 8000);
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.47.10/dist/umd/supabase.min.js";
  s.integrity = "sha384-z4iWwfGok6nwo14qorcgp9QHDhY0q4kM3S2mWKmdxg/N9+jiyxlx6oqp6vHl3t8V"; s.crossOrigin = "anonymous";
  s.async = true;
  s.onload = () => {
    clearTimeout(timer);
    if (window.supabase && !sb) {
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
      sbWaiters.splice(0).forEach((cb) => { try { cb(); } catch (e) {} });
    }
    settle();
  };
  s.onerror = () => { clearTimeout(timer); settle(); };
  document.head.appendChild(s);
}

const $ = (s, r) => (r || document).querySelector(s);
const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const todayStr = () => { const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
    "-" + String(d.getDate()).padStart(2, "0"); };
const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
/* Mobile number ek hi tarike se saaf karo: +91/0 hatakar 10 ank */
const cleanPhone = (v) => String(v || "").replace(/\D/g, "")
  .replace(/^91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
const validPhone = (v) => /^[6-9]\d{9}$/.test(cleanPhone(v));
const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ""));
const localDateStr = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
  "-" + String(d.getDate()).padStart(2, "0");

/* ---------- Hindi / English language ---------- */
let LANG = "hi";
try { LANG = localStorage.getItem("anvi_lang") === "en" ? "en" : "hi"; } catch (e) {}
/* [asal text, Hindi (Devanagari), English] — doctor ke naam, number aur
   hospital ka naam jaan-boojh kar nahi badle gaye hain. */
const I18N = [
  ["Doctors par jayein", "डॉक्टरों पर जाएँ", "Skip to doctors"],
  ["Sevaayein", "सेवाएँ", "Services"],
  ["Quick links", "त्वरित लिंक", "Quick links"],
  ["Hospital ka link share karein", "अस्पताल का लिंक शेयर करें", "Share hospital link"],
  ["Phone par app jodein", "फ़ोन पर ऐप जोड़ें", "Add app to phone"],
  ["Link copy ho gaya — jahan chahein bhejein.", "लिंक कॉपी हो गया — जहाँ चाहें भेजें।", "Link copied — send it anywhere."],
  ["Upar jayein", "ऊपर जाएँ", "Back to top"],
  ["doctor dikh rahe hain", "डॉक्टर दिख रहे हैं", "doctor(s) shown"],
  ["Sawaal-Jawaab", "सवाल-जवाब", "FAQ"],
  ["OPD Appointment", "OPD अपॉइंटमेंट", "OPD Appointment"],
  ["Token System", "टोकन सिस्टम", "Token System"],
  ["Call par Sampark", "कॉल पर संपर्क", "Contact by Call"],
  ["Maps par Raasta", "Maps पर रास्ता", "Directions on Maps"],
  ["Doctor ya department khojein", "डॉक्टर या विभाग खोजें", "Search doctor or department"],
  ["Sab jawaab kholein", "सब जवाब खोलें", "Open all answers"],
  ["Sab jawaab band karein", "सब जवाब बंद करें", "Close all answers"],
  ["Hamari Sevaayein", "हमारी सेवाएँ", "Our Services"],
  ["Department ke hisaab se appointment lein. Kisi khaas seva ki pakki jaankari ke liye call karein.", "विभाग के हिसाब से अपॉइंटमेंट लें। किसी खास सेवा की पक्की जानकारी के लिए कॉल करें।", "Book an appointment by department. Please call for confirmed information about any specific service."],
  ["Appointment Kaise Milega", "अपॉइंटमेंट कैसे मिलेगा", "How to Get an Appointment"],
  ["Form Bharo ya Call Karo", "फ़ॉर्म भरें या कॉल करें", "Fill the Form or Call"],
  ["Naam, mobile number aur tareekh dein.", "नाम, मोबाइल नंबर और तारीख़ दें।", "Give your name, mobile number and date."],
  ["Token Number Lo", "टोकन नंबर लें", "Get a Token Number"],
  ["Form bhejte hi token milega, use sambhal kar rakhein.", "फ़ॉर्म भेजते ही टोकन मिलेगा, उसे संभाल कर रखें।", "You will get a token as soon as you submit the form; keep it safe."],
  ["Samay Pakka Karo", "समय पक्का करें", "Confirm the Time"],
  ["Hospital se call karke samay pakka kiya jayega.", "अस्पताल से कॉल करके समय पक्का किया जाएगा।", "The hospital will call to confirm the time."],
  ["Aaj", "आज", "Today"],
  ["Kal", "कल", "Tomorrow"],
  ["Parso", "परसों", "Day After"],
  ["Aksar Poochhe Jaane Wale Sawaal", "अक्सर पूछे जाने वाले सवाल", "Frequently Asked Questions"],
  ["Appointment kaise loon?", "अपॉइंटमेंट कैसे लूँ?", "How do I book an appointment?"],
  ["Upar wala form bharo, token number milega. Hospital se call karke samay pakka kiya jayega. Call karke bhi appointment le sakte hain.", "ऊपर वाला फ़ॉर्म भरें, टोकन नंबर मिलेगा। अस्पताल से कॉल करके समय पक्का किया जाएगा। कॉल करके भी अपॉइंटमेंट ले सकते हैं।", "Fill the form above to get a token number. The hospital will call to confirm the time. You can also book by calling."],
  ["Doctor ki fees aur samay kahan milega?", "डॉक्टर की फ़ीस और समय कहाँ मिलेगा?", "Where can I see doctor fees and timings?"],
  ["Upar Doctors hisse me har doctor ka samay aur fees diya hai. Aane se pehle call karke pakka kar lein, samay badal sakta hai.", "ऊपर डॉक्टर हिस्से में हर डॉक्टर का समय और फ़ीस दिया है। आने से पहले कॉल करके पक्का कर लें, समय बदल सकता है।", "Every doctor's timing and fees are given in the Doctors section above. Please call to confirm before coming, as timings can change."],
  ["Emergency me kya karoon?", "आपातकाल में क्या करूँ?", "What should I do in an emergency?"],
  ["Online form ka intezaar na karein, turant call karein. Gambhir haalat me 108 ambulance bhi bulayein.", "ऑनलाइन फ़ॉर्म का इंतज़ार न करें, तुरंत कॉल करें। गंभीर हालत में 108 एम्बुलेंस भी बुलाएँ।", "Do not wait for the online form — call immediately. In a serious condition, also call the 108 ambulance."],
  ["Report kahan milegi?", "रिपोर्ट कहाँ मिलेगी?", "Where will I get my report?"],
  ["Report is website par download nahi hoti. Report ki jaankari ke liye hospital me call karein.", "रिपोर्ट इस वेबसाइट पर डाउनलोड नहीं होती। रिपोर्ट की जानकारी के लिए अस्पताल में कॉल करें।", "Reports cannot be downloaded from this website. Please call the hospital for report information."],
  ["Bill aur payment ki jaankari?", "बिल और भुगतान की जानकारी?", "Bill and payment information?"],
  ["Bill hospital ke billing counter se milta hai. Bill number saath rakhkar call karein, bakaya aur jama rakam ki jaankari mil jayegi.", "बिल अस्पताल के बिलिंग काउंटर से मिलता है। बिल नंबर साथ रखकर कॉल करें, बकाया और जमा राशि की जानकारी मिल जाएगी।", "Bills are given at the hospital billing counter. Call with your bill number ready to ask about the balance and amount paid."],
  ["Meri jaankari surakshit hai?", "मेरी जानकारी सुरक्षित है?", "Is my information safe?"],
  ["Aapki jaankari sirf appointment aur hospital sampark ke liye hai. Ye public ko nahi dikhti, sirf hospital staff login karke dekh sakta hai.", "आपकी जानकारी सिर्फ़ अपॉइंटमेंट और अस्पताल संपर्क के लिए है। यह जनता को नहीं दिखती, सिर्फ़ अस्पताल स्टाफ लॉगिन करके देख सकता है।", "Your information is used only for the appointment and hospital contact. It is not visible to the public; only hospital staff can see it after logging in."],
  ["Is department me appointment lo", "इस विभाग में अपॉइंटमेंट लें", "Book in this department"],
  ["doctor uplabdh", "डॉक्टर उपलब्ध", "doctor(s) available"],
  ["Jaankari ke liye call karein", "जानकारी के लिए कॉल करें", "Call for information"],
  ["Koi doctor nahi mila — naam badal kar khojein ya call karein.", "कोई डॉक्टर नहीं मिला — नाम बदलकर खोजें या कॉल करें।", "No doctor found — try another name or call us."],
  ["Aaj ki Queue", "आज की कतार", "Today's Queue"],
  ["Agla Patient", "अगला मरीज", "Next Patient"],
  ["Intezaar me", "इंतज़ार में", "Waiting"],
  ["Aaj ho gaye", "आज हो गए", "Done today"],
  ["Aaj koi appointment nahi hai.", "आज कोई अपॉइंटमेंट नहीं है।", "There are no appointments today."],
  ["Aaj kul", "आज कुल", "Total today"],
  ["Queue khaali hai.", "कतार खाली है।", "The queue is empty."],
  ["Skip to doctors", "डॉक्टरों पर जाएँ", "Skip to doctors"],
  ["Sahi 10 ank ka mobile number daalein.", "सही 10 अंक का मोबाइल नंबर डालें।", "Please enter a correct 10-digit mobile number."],
  ["Umar sahi daalein (0 se 120 saal).", "उम्र सही डालें (0 से 120 साल)।", "Please enter a correct age (0 to 120 years)."],
  ["Tareekh aaj ya aage ki chunein, purani tareekh nahi chalegi.", "तारीख़ आज या आगे की चुनें, पुरानी तारीख़ नहीं चलेगी।", "Please choose today or a future date; a past date will not work."],
  ["Appointment sirf aaj se 90 din ke andar ki tareekh par milegi.", "अपॉइंटमेंट सिर्फ़ आज से 90 दिन के अंदर की तारीख़ पर मिलेगी।", "Appointments can be booked only for a date within 90 days from today."],
  ["Doctor ki jaankari jald update hogi — appointment ke liye call karein.", "डॉक्टर की जानकारी जल्द अपडेट होगी — अपॉइंटमेंट के लिए कॉल करें।", "Doctor information will be updated soon — please call to book an appointment."],
  ["Call Karein", "कॉल करें", "Call Now"],
  ["DEMO mode: Supabase config abhi nahi dala hai, isliye data isi browser me rahega.", "डेमो मोड: Supabase कॉन्फ़िग अभी नहीं डाला है, इसलिए डेटा इसी ब्राउज़र में रहेगा।", "DEMO mode: Supabase config is not added yet, so data will stay in this browser."],
  ["Asal live ke liye", "असली लाइव के लिए", "For the real live site, add the Supabase URL and anon key in"],
  ["me Supabase URL aur anon key daalo (README dekho).", "में Supabase URL और anon key डालो (README देखें)।", "(see README)."],
  ["Aapki sehat, hamari zimmedari", "आपकी सेहत, हमारी ज़िम्मेदारी", "Your health, our responsibility"],
  ["Dhanyavaad. Aapki sehat, hamari zimmedari.", "धन्यवाद। आपकी सेहत, हमारी ज़िम्मेदारी।", "Thank you. Your health, our responsibility."],
  ["Appointment Book Karo", "अपॉइंटमेंट बुक करें", "Book Appointment"],
  ["Instagram par DM karo", "Instagram पर DM करें", "DM on Instagram"],
  ["📍 Google Maps par raasta dekho", "📍 Google Maps पर रास्ता देखें", "📍 Get directions on Google Maps"],
  ["Emergency me turant call karein:", "आपातकाल में तुरंत कॉल करें:", "In an emergency, call immediately:"],
  ["Appointment + Token", "अपॉइंटमेंट + टोकन", "Appointment + Token"],
  ["2 Number", "2 नंबर", "2 Numbers"],
  ["Sampark ke liye", "संपर्क के लिए", "For contact"],
  ["Hamare Doctors", "हमारे डॉक्टर", "Our Doctors"],
  ["Doctor ka samay aur fees neeche diye hain. Aane se pehle call karke pakka kar lein.", "डॉक्टर का समय और फ़ीस नीचे दिए हैं। आने से पहले कॉल करके पक्का कर लें।", "Doctor timings and fees are given below. Please call to confirm before coming."],
  ["OPD Timing jald update hogi", "OPD का समय जल्द अपडेट होगा", "OPD timing will be updated soon"],
  ["Fees jald update hogi — jaankari ke liye call karein", "फ़ीस जल्द अपडेट होगी — जानकारी के लिए कॉल करें", "Fees will be updated soon — please call for details"],
  ["OPD Timing:", "OPD का समय:", "OPD Timing:"],
  ["Koi bhi / baad me tay hoga", "कोई भी / बाद में तय होगा", "Any / to be decided later"],
  ["Form bharo, token number milega. Hospital se sampark karke samay pakka kiya jayega.", "फ़ॉर्म भरें, टोकन नंबर मिलेगा। अस्पताल से संपर्क करके समय पक्का किया जाएगा।", "Fill the form to get a token number. The hospital will contact you to confirm the time."],
  ["Patient ka naam", "मरीज का नाम", "Patient name"],
  ["Poora naam", "पूरा नाम", "Full name"],
  ["Umar", "उम्र", "Age"],
  ["Saal", "साल", "Years"],
  ["Mobile number", "मोबाइल नंबर", "Mobile number"],
  ["10 ank ka number", "10 अंकों का नंबर", "10-digit number"],
  ["Tareekh", "तारीख़", "Date"],
  ["Samay (agar pasand ho)", "समय (अगर पसंद हो)", "Time (if preferred)"],
  ["Dikkat / bimari ke baare me", "दिक्कत / बीमारी के बारे में", "About the problem / illness"],
  ["Jaise: pet me dard, bukhar, chot...", "जैसे: पेट में दर्द, बुखार, चोट...", "For example: stomach pain, fever, injury..."],
  ["Privacy Notice:", "गोपनीयता सूचना:", "Privacy Notice:"],
  ["Aapki jaankari (naam, mobile, dikkat) sirf appointment aur hospital sampark ke liye istemaal hogi.", "आपकी जानकारी (नाम, मोबाइल, दिक्कत) सिर्फ़ अपॉइंटमेंट और अस्पताल संपर्क के लिए इस्तेमाल होगी।", "Your details (name, mobile, problem) will be used only for the appointment and hospital contact."],
  ["Ye jaankari public ko nahi dikhti, sirf hospital staff login karke dekh sakta hai. Bimari ki jaankari utni hi likhein jitni zaroori ho.", "यह जानकारी जनता को नहीं दिखती, सिर्फ़ अस्पताल स्टाफ लॉगिन करके देख सकता है। बीमारी की जानकारी उतनी ही लिखें जितनी ज़रूरी हो।", "This information is not visible to the public; only hospital staff can see it after logging in. Please share only as much health information as needed."],
  ["Main sahmat hoon ki meri jaankari appointment ke liye hospital ke paas save ho aur hospital mujhe call/DM kar sake.", "मैं सहमत हूँ कि मेरी जानकारी अपॉइंटमेंट के लिए अस्पताल के पास सेव हो और अस्पताल मुझे कॉल/DM कर सके।", "I agree that my details may be saved by the hospital for the appointment and the hospital may call/DM me."],
  ["Appointment Bhejo", "अपॉइंटमेंट भेजें", "Send Appointment"],
  ["Turant madad chahiye to online form ka intezaar na karein, seedha call karein.", "तुरंत मदद चाहिए तो ऑनलाइन फ़ॉर्म का इंतज़ार न करें, सीधा कॉल करें।", "If you need urgent help, do not wait for the online form — call directly."],
  ["Gambhir haalat me nazdeeki emergency seva / 108 ambulance bhi bulayein.", "गंभीर हालत में नज़दीकी आपातकालीन सेवा / 108 एम्बुलेंस भी बुलाएँ।", "In a serious condition, also call the nearest emergency service / 108 ambulance."],
  ["appointment ke liye DM karein", "अपॉइंटमेंट के लिए DM करें", "DM for an appointment"],
  ["Hospital tak pahunchne ke liye upar wale Maps button par click karein. Doctor ka samay upar Doctors hisse me diya hai — aane se pehle call karke pakka kar lein.", "अस्पताल तक पहुँचने के लिए ऊपर वाले Maps बटन पर क्लिक करें। डॉक्टर का समय ऊपर डॉक्टर हिस्से में दिया है — आने से पहले कॉल करके पक्का कर लें।", "Click the Maps button above for directions to the hospital. Doctor timings are given in the Doctors section above — please call to confirm before coming."],
  ["Sirf hospital staff ke liye. Login Supabase Auth se hota hai, password server par check hota hai.", "सिर्फ़ अस्पताल स्टाफ के लिए। लॉगिन Supabase Auth से होता है, पासवर्ड सर्वर पर जाँचा जाता है।", "For hospital staff only. Login uses Supabase Auth; the password is checked on the server."],
  ["1. Apna role chunein", "1. अपना रोल चुनें", "1. Choose your role"],
  ["2. Fir apni email aur password daalein. Har role ko sirf uske kaam ke page dikhenge.", "2. फिर अपनी ईमेल और पासवर्ड डालें। हर रोल को सिर्फ़ उसके काम के पेज दिखेंगे।", "2. Then enter your email and password. Each role sees only its own pages."],
  ["Login Karo", "लॉगिन करें", "Log In"],
  ["Naya staff account Admin Supabase se banata hai. Account band (inactive) ho to Admin se chalu karwao.", "नया स्टाफ अकाउंट एडमिन Supabase से बनाता है। अकाउंट बंद हो तो एडमिन से चालू करवाएँ।", "The Admin creates new staff accounts in Supabase. If your account is inactive, ask the Admin to activate it."],
  ["← Website par wapas", "← वेबसाइट पर वापस", "← Back to website"],
  ["Pehle privacy sahmati (consent) par tick karein.", "पहले गोपनीयता सहमति पर टिक करें।", "Please tick the privacy consent first."],
  ["Bhej rahe hain...", "भेज रहे हैं...", "Sending..."],
  ["Booking save nahi hui. Kripya call karein:", "बुकिंग सेव नहीं हुई। कृपया कॉल करें:", "The booking could not be saved. Please call:"],
  ["Appointment mil gayi. Aapka token:", "अपॉइंटमेंट मिल गई। आपका टोकन:", "Appointment received. Your token:"],
  [". Hospital se call karke samay pakka kiya jayega.", "। अस्पताल से कॉल करके समय पक्का किया जाएगा।", ". The hospital will call to confirm the time."],
  ["Supabase config abhi nahi dala hai, isliye asal login nahi chalega. README ke steps se config.js bharo.", "Supabase कॉन्फ़िग अभी नहीं डाला है, इसलिए असली लॉगिन नहीं चलेगा। README के चरणों से config.js भरें।", "Supabase config is not added yet, so real login will not work. Fill config.js using the README steps."],
  ["Pehle apna role chunein (Admin / Doctor / Receptionist / Nurse / Pharmacy / Billing).", "पहले अपना रोल चुनें (एडमिन / डॉक्टर / रिसेप्शनिस्ट / नर्स / फार्मेसी / बिलिंग)।", "Choose your role first (Admin / Doctor / Receptionist / Nurse / Pharmacy / Billing)."],
  ["Login ho raha hai...", "लॉगिन हो रहा है...", "Logging in..."],
  ["Login nahi hua: email/password galat hai ya account band hai.", "लॉगिन नहीं हुआ: ईमेल/पासवर्ड गलत है या अकाउंट बंद है।", "Login failed: the email/password is wrong or the account is inactive."],
  ["Internet slow hai, login server se jud nahi paya. Thodi der baad dobara try karein.", "इंटरनेट धीमा है, लॉगिन सर्वर से जुड़ नहीं पाया। थोड़ी देर बाद दोबारा कोशिश करें।", "The internet is slow and the login server could not be reached. Please try again in a little while."],
  ["Role galat chuna hai. Is account ka asal role", "रोल गलत चुना है। इस अकाउंट का असली रोल", "Wrong role selected. This account's actual role is"],
  ["hai — upar wahi role chun kar dobara login karein.", "है — ऊपर वही रोल चुनकर दोबारा लॉगिन करें।", "— select that role above and log in again."],
  ["Account abhi chalu nahi hai. Admin se role dekar activate karwao.", "अकाउंट अभी चालू नहीं है। एडमिन से रोल देकर सक्रिय करवाएँ।", "This account is not active yet. Ask the Admin to assign a role and activate it."],
  ["Admin Report Dashboard", "एडमिन रिपोर्ट डैशबोर्ड", "Admin Report Dashboard"],
  ["ICU beds full hain.", "ICU बेड भरे हुए हैं।", "ICU beds are full."],
  ["appointment pending hain — confirm karo.", "अपॉइंटमेंट लंबित हैं — पक्का करें।", "appointments are pending — please confirm them."],
  ["Pharmacy me", "फार्मेसी में", "In pharmacy,"],
  ["item kam stock par hain.", "आइटम कम स्टॉक पर हैं।", "items are low in stock."],
  ["Aaj ke Patients / Appointments", "आज के मरीज / अपॉइंटमेंट", "Today's Patients / Appointments"],
  ["Khali Beds (kul)", "खाली बेड (कुल)", "Free Beds (total)"],
  ["Aaj ka Revenue (mila hua)", "आज की आय (मिली हुई)", "Today's Revenue (received)"],
  ["Doctors (list me)", "डॉक्टर (सूची में)", "Doctors (in list)"],
  ["Pending Appointments", "लंबित अपॉइंटमेंट", "Pending Appointments"],
  ["Pichhle 7 din — Appointments", "पिछले 7 दिन — अपॉइंटमेंट", "Last 7 days — Appointments"],
  ["Department ke hisaab se", "विभाग के हिसाब से", "By department"],
  ["Ward-wise Bed Occupancy", "वार्ड के हिसाब से बेड स्थिति", "Ward-wise Bed Occupancy"],
  ["Haal ki Appointments", "हाल की अपॉइंटमेंट", "Recent Appointments"],
  ["Abhi koi appointment nahi hai.", "अभी कोई अपॉइंटमेंट नहीं है।", "There are no appointments yet."],
  ["Badlo", "बदलें", "Change"],
  ["Last 7 Days", "पिछले 7 दिन", "Last 7 Days"],
  ["Monthly", "महीने का", "Monthly"],
  ["Sab Department", "सभी विभाग", "All Departments"],
  ["CSV Export", "CSV निर्यात", "CSV Export"],
  ["Print / PDF", "प्रिंट / PDF", "Print / PDF"],
  ["Naya Patient (Walk-in) Jodo", "नया मरीज (वॉक-इन) जोड़ें", "Add New Patient (Walk-in)"],
  ["Patient naam", "मरीज का नाम", "Patient name"],
  ["Dikkat", "दिक्कत", "Problem"],
  ["Token Do", "टोकन दें", "Give Token"],
  ["List (", "सूची (", "List ("],
  ["Appointment Edit", "अपॉइंटमेंट बदलें", "Edit Appointment"],
  ["OPD Note", "OPD नोट", "OPD Note"],
  ["Follow-up tareekh", "फॉलो-अप तारीख़", "Follow-up date"],
  ["Save Karo", "सेव करें", "Save"],
  ["Staff — Add / Edit / Delete", "स्टाफ — जोड़ें / बदलें / हटाएँ", "Staff — Add / Edit / Delete"],
  ["Zaroori note:", "ज़रूरी नोट:", "Important note:"],
  ["Asal login account Supabase Auth se banta hai", "असली लॉगिन अकाउंट Supabase Auth से बनता है", "The real login account is created in Supabase Auth"],
  ["aur abhi website se naya sign-up", "और अभी वेबसाइट से नया साइन-अप", "and new sign-up from the website is currently"],
  ["band", "बंद", "disabled"],
  ["hai. Isliye yahan staff jodne par", "है। इसलिए यहाँ स्टाफ जोड़ने पर", ". So adding staff here creates"],
  ["sirf pending entry banti hai. Login chalu karne ke liye Admin ko Supabase Dashboard >", "सिर्फ़ लंबित एंट्री बनती है। लॉगिन चालू करने के लिए एडमिन को Supabase Dashboard >", "only a pending entry. To activate login, the Admin must go to Supabase Dashboard >"],
  ["Authentication > Users > Add user me wahi email aur password banana hoga.", "Authentication > Users > Add user में वही ईमेल और पासवर्ड बनाना होगा।", "Authentication > Users > Add user and create the same email and password."],
  ["Uske baad staff neeche list me dikhega — yahan se uska role, naam, phone aur", "उसके बाद स्टाफ नीचे सूची में दिखेगा — यहाँ से उसका रोल, नाम, फ़ोन और", "After that the staff member will appear in the list below — from here you can change their role, name, phone and"],
  ["active/band badal sakte ho.", "चालू/बंद बदल सकते हैं।", "active/inactive status."],
  ["Naya Staff Jodo", "नया स्टाफ जोड़ें", "Add New Staff"],
  ["Staff naam", "स्टाफ का नाम", "Staff name"],
  ["Email (login ke liye)", "ईमेल (लॉगिन के लिए)", "Email (for login)"],
  ["Staff Jodo", "स्टाफ जोड़ें", "Add Staff"],
  ["Pending Staff (Supabase me user banana baaki)", "लंबित स्टाफ (Supabase में यूज़र बनाना बाकी)", "Pending Staff (user still to be created in Supabase)"],
  ["Password ke baare me:", "पासवर्ड के बारे में:", "About passwords:"],
  ["Staff ka asal password", "स्टाफ का असली पासवर्ड", "A staff member's real password"],
  ["koi nahi dekh sakta — Admin bhi nahi. Supabase password ko hash karke rakhta hai,", "कोई नहीं देख सकता — एडमिन भी नहीं। Supabase पासवर्ड को हैश करके रखता है,", "cannot be seen by anyone — not even the Admin. Supabase stores passwords hashed,"],
  ["isliye password dikhana mumkin nahi hai. Koi staff password bhool jaye to neeche", "इसलिए पासवर्ड दिखाना संभव नहीं है। कोई स्टाफ पासवर्ड भूल जाए तो नीचे", "so showing the password is not possible. If a staff member forgets their password, use"],
  ["\"Password Reset Link Bhejo\"", "\"पासवर्ड रीसेट लिंक भेजें\"", "\"Send Password Reset Link\""],
  ["dabayein, uski email par naya password", "दबाएँ, उसकी ईमेल पर नया पासवर्ड", "below and a link to create a new password"],
  ["banane ka link chala jayega.", "बनाने का लिंक चला जाएगा।", "will be sent to their email."],
  ["Chalu Staff List", "चालू स्टाफ सूची", "Active Staff List"],
  ["Staff Edit", "स्टाफ बदलें", "Edit Staff"],
  ["Login ID (Email)", "लॉगिन ID (ईमेल)", "Login ID (Email)"],
  ["staff ki email", "स्टाफ की ईमेल", "staff email"],
  ["Halat", "स्थिति", "Status"],
  ["Active (chalu)", "सक्रिय (चालू)", "Active"],
  ["Email save nahi hai — schema update chalao", "ईमेल सेव नहीं है — स्कीमा अपडेट चलाएँ", "Email not saved — run the schema update"],
  ["Password Reset Link Bhejo", "पासवर्ड रीसेट लिंक भेजें", "Send Password Reset Link"],
  ["Band Karo", "बंद करें", "Deactivate"],
  ["Chalu Karo", "चालू करें", "Activate"],
  ["Abhi koi staff profile nahi hai.", "अभी कोई स्टाफ प्रोफ़ाइल नहीं है।", "There are no staff profiles yet."],
  ["Delete karne par staff ka profile hat jayega aur login band ho jayega.", "हटाने पर स्टाफ की प्रोफ़ाइल हट जाएगी और लॉगिन बंद हो जाएगा।", "Deleting removes the staff profile and disables login."],
  ["Asal Auth user Supabase se alag se hatana hoga.", "असली Auth यूज़र Supabase से अलग से हटाना होगा।", "The actual Auth user must be removed separately in Supabase."],
  ["Print window khul nahi paya — browser me popup allow karo.", "प्रिंट विंडो खुल नहीं पाई — ब्राउज़र में पॉपअप अनुमति दें।", "The print window could not open — allow popups in the browser."],
  ["HOSPITAL BILL / RASID", "अस्पताल बिल / रसीद", "HOSPITAL BILL / RECEIPT"],
  ["Sampark:", "संपर्क:", "Contact:"],
  ["Bill No:", "बिल नंबर:", "Bill No:"],
  ["Tareekh:", "तारीख़:", "Date:"],
  ["Patient ka naam:", "मरीज का नाम:", "Patient name:"],
  ["Vivaran", "विवरण", "Description"],
  ["Rakam", "रकम", "Amount"],
  ["Hospital bill", "अस्पताल बिल", "Hospital bill"],
  ["Mila hua (paid)", "मिला हुआ", "Received (paid)"],
  ["Baaki rakam (due)", "बाकी रकम", "Balance due"],
  ["Patient / Parivar ke hastakshar", "मरीज / परिवार के हस्ताक्षर", "Patient / Family signature"],
  ["Hospital ki taraf se hastakshar", "अस्पताल की ओर से हस्ताक्षर", "Hospital signature"],
  ["Doctor Edit", "डॉक्टर बदलें", "Edit Doctor"],
  ["Chalu (website par dikhe)", "चालू (वेबसाइट पर दिखे)", "Active (shown on website)"],
  ["Band (na dikhe)", "बंद (न दिखे)", "Inactive (hidden)"],
  ["Naya doctor Admin page se jodte hain.", "नया डॉक्टर एडमिन पेज से जोड़ते हैं।", "New doctors are added from the Admin page."],
  ["Offers — Sirf Staff Ke Liye", "ऑफ़र — सिर्फ़ स्टाफ के लिए", "Offers — Staff Only"],
  ["Ye offers public website par nahi dikhte.", "ये ऑफ़र सार्वजनिक वेबसाइट पर नहीं दिखते।", "These offers are not shown on the public website."],
  ["Offer ka naam", "ऑफ़र का नाम", "Offer name"],
  ["Discount, jaise 20% off", "छूट, जैसे 20% off", "Discount, e.g. 20% off"],
  ["Offer Jodo", "ऑफ़र जोड़ें", "Add Offer"],
  ["Abhi koi offer nahi hai.", "अभी कोई ऑफ़र नहीं है।", "There are no offers yet."],
  ["Kul Beds", "कुल बेड", "Total Beds"],
  ["Bhare Beds", "भरे बेड", "Occupied Beds"],
  ["Khali Beds", "खाली बेड", "Free Beds"],
  ["Naya Ward Jodo", "नया वार्ड जोड़ें", "Add New Ward"],
  ["Ward naam", "वार्ड का नाम", "Ward name"],
  ["Type, jaise ICU / General", "प्रकार, जैसे ICU / General", "Type, e.g. ICU / General"],
  ["Kul beds", "कुल बेड", "Total beds"],
  ["Bhare beds", "भरे बेड", "Occupied beds"],
  ["Ward Jodo", "वार्ड जोड़ें", "Add Ward"],
  ["Ward Edit", "वार्ड बदलें", "Edit Ward"],
  ["Bhare beds badlo", "भरे बेड बदलें", "Change occupied beds"],
  ["Abhi koi ward nahi hai.", "अभी कोई वार्ड नहीं है।", "There are no wards yet."],
  ["Pharmacy Stock", "फार्मेसी स्टॉक", "Pharmacy Stock"],
  ["Dawa / item naam", "दवा / आइटम का नाम", "Medicine / item name"],
  ["Item Jodo", "आइटम जोड़ें", "Add Item"],
  ["Kam stock", "कम स्टॉक", "Low stock"],
  ["Theek hai", "ठीक है", "OK"],
  ["Abhi koi item nahi hai.", "अभी कोई आइटम नहीं है।", "There are no items yet."],
  ["Naya Bill Banao", "नया बिल बनाएँ", "Create New Bill"],
  ["Bill rakam", "बिल रकम", "Bill amount"],
  ["Mila hua", "मिला हुआ", "Received"],
  ["Status apne aap", "स्थिति अपने आप", "Status automatic"],
  ["Notes, jaise OPD / dawa", "नोट, जैसे OPD / दवा", "Notes, e.g. OPD / medicine"],
  ["Bill Banao", "बिल बनाएँ", "Create Bill"],
  ["Bill Edit", "बिल बदलें", "Edit Bill"],
  ["Mila hua paisa", "मिला हुआ पैसा", "Amount received"],
  ["Print Bill", "बिल प्रिंट करें", "Print Bill"],
  ["Baaki", "बाकी", "Balance"],
  ["Mila", "मिला", "Received"],
  ["Bill", "बिल", "Bill"],
  ["Abhi koi bill nahi hai.", "अभी कोई बिल नहीं है।", "There are no bills yet."],
  ["Admin — Sab Kuch Badlo", "एडमिन — सब कुछ बदलें", "Admin — Change Everything"],
  ["Admin — Sab Badlo", "एडमिन — सब बदलें", "Admin — Change All"],
  ["Yahan se doctors jodo/edit/delete karo. Staff ke liye alag", "यहाँ से डॉक्टर जोड़ें/बदलें/हटाएँ। स्टाफ के लिए अलग", "Add/edit/delete doctors here. For staff there is a separate"],
  ["page hai. Hospital naam, number aur Instagram", "पेज है। अस्पताल का नाम, नंबर और Instagram", "page. Hospital name, numbers and Instagram are changed in"],
  ["se badalte hain.", "से बदलते हैं।", "."],
  ["Naya Doctor Jodo", "नया डॉक्टर जोड़ें", "Add New Doctor"],
  ["Doctor naam", "डॉक्टर का नाम", "Doctor name"],
  ["Timing, jaise 10AM-2PM", "समय, जैसे 10AM-2PM", "Timing, e.g. 10AM-2PM"],
  ["Doctor Jodo", "डॉक्टर जोड़ें", "Add Doctor"],
  ["Offers Admin ke Offers page se bante hain. Wards/Pharmacy/Billing", "ऑफ़र एडमिन के ऑफ़र पेज से बनते हैं। वार्ड/फार्मेसी/बिलिंग", "Offers are created from the Admin Offers page. Wards/Pharmacy/Billing"],
  ["unke apne page se badalte hain.", "उनके अपने पेज से बदलते हैं।", "are changed from their own pages."],
  ["Ye offer delete kar dein?", "यह ऑफ़र हटा दें?", "Delete this offer?"],
  ["Ye doctor list se hata dein?", "यह डॉक्टर सूची से हटा दें?", "Remove this doctor from the list?"],
  ["Ye bill delete kar dein?", "यह बिल हटा दें?", "Delete this bill?"],
  ["Ye ward delete kar dein?", "यह वार्ड हटा दें?", "Delete this ward?"],
  ["Ye appointment delete kar dein?", "यह अपॉइंटमेंट हटा दें?", "Delete this appointment?"],
  ["Is staff ka login band kar dein?", "इस स्टाफ का लॉगिन बंद कर दें?", "Deactivate this staff member's login?"],
  ["Is staff ka login chalu kar dein?", "इस स्टाफ का लॉगिन चालू कर दें?", "Activate this staff member's login?"],
  ["Save nahi hua:", "सेव नहीं हुआ:", "Could not save:"],
  ["Staff profile delete kar dein? Login band ho jayega.", "स्टाफ प्रोफ़ाइल हटा दें? लॉगिन बंद हो जाएगा।", "Delete the staff profile? Login will be disabled."],
  ["Delete nahi hua:", "हटाया नहीं गया:", "Could not delete:"],
  ["par password reset link bhejein?", "पर पासवर्ड रीसेट लिंक भेजें?", "— send a password reset link to this email?"],
  ["Link nahi gaya:", "लिंक नहीं गया:", "The link could not be sent:"],
  ["Password reset link", "पासवर्ड रीसेट लिंक", "Password reset link sent to"],
  ["par bhej diya gaya hai.", "पर भेज दिया गया है।", "."],
  ["Demo mode hai — Supabase config dalne ke baad ye save hoga.", "डेमो मोड है — Supabase कॉन्फ़िग डालने के बाद यह सेव होगा।", "This is demo mode — it will save after the Supabase config is added."],
  ["Staff pending list me jud gaya. Login chalu karne ke liye Supabase Authentication me isi email se user banao, fir yahan role/active set karo.", "स्टाफ लंबित सूची में जुड़ गया। लॉगिन चालू करने के लिए Supabase Authentication में इसी ईमेल से यूज़र बनाएँ, फिर यहाँ रोल/सक्रिय सेट करें।", "Staff added to the pending list. To activate login, create a user with this email in Supabase Authentication, then set the role/active status here."],
  ["Bhare beds kul beds se zyada nahi ho sakte.", "भरे बेड कुल बेड से ज़्यादा नहीं हो सकते।", "Occupied beds cannot exceed total beds."],
  ["Hatao", "हटाएँ", "Remove"],
  ["Offers (Staff)", "ऑफ़र (स्टाफ)", "Offers (Staff)"],
  ["Wards & Beds", "वार्ड और बेड", "Wards & Beds"],
  ["Mahila (Gynecology)", "महिला (स्त्री रोग)", "Gynecology"],
  ["Bachche (Pediatrics)", "बच्चे (बाल रोग)", "Pediatrics"],
  ["Receptionist", "रिसेप्शनिस्ट", "Receptionist"],
  ["reception", "रिसेप्शनिस्ट", "Receptionist"],
  ["pending", "लंबित", "Pending"],
  ["confirmed", "पक्का", "Confirmed"],
  ["cancelled", "रद्द", "Cancelled"],
  ["partial", "आंशिक", "Partial"],
  ["paid", "भुगतान हो गया", "Paid"],
  ["done", "हो गया", "Done"],
  ["Today", "आज", "Today"],
  ["Appointments", "अपॉइंटमेंट", "Appointments"],
  ["Appointment", "अपॉइंटमेंट", "Appointment"],
  ["Emergency", "आपातकाल", "Emergency"],
  ["Sampark", "संपर्क", "Contact"],
  ["Staff Login", "स्टाफ लॉगिन", "Staff Login"],
  ["Dashboard", "डैशबोर्ड", "Dashboard"],
  ["Logout", "लॉगआउट", "Logout"],
  ["Doctors", "डॉक्टर", "Doctors"],
  ["Doctor", "डॉक्टर", "Doctor"],
  ["doctor", "डॉक्टर", "Doctor"],
  ["Admin", "एडमिन", "Admin"],
  ["admin", "एडमिन", "Admin"],
  ["Nurse", "नर्स", "Nurse"],
  ["nurse", "नर्स", "Nurse"],
  ["Pharmacy", "फार्मेसी", "Pharmacy"],
  ["pharmacy", "फार्मेसी", "Pharmacy"],
  ["Billing", "बिलिंग", "Billing"],
  ["billing", "बिलिंग", "Billing"],
  ["Staff", "स्टाफ", "Staff"],
  ["Offers", "ऑफ़र", "Offers"],
  ["Department", "विभाग", "Department"],
  ["Surgery", "सर्जरी", "Surgery"],
  ["General", "सामान्य", "General"],
  ["Ward", "वार्ड", "Ward"],
  ["Beds", "बेड", "Beds"],
  ["Khali", "खाली", "Free"],
  ["Bhare", "भरे", "Occupied"],
  ["Kul", "कुल", "Total"],
  ["Type", "प्रकार", "Type"],
  ["Action", "कार्रवाई", "Action"],
  ["Edit", "बदलें", "Edit"],
  ["Delete", "हटाएँ", "Delete"],
  ["Cancel", "रद्द करें", "Cancel"],
  ["Chalu", "चालू", "Active"],
  ["Active", "सक्रिय", "Active"],
  ["Band", "बंद", "Inactive"],
  ["Naam", "नाम", "Name"],
  ["Mobile", "मोबाइल", "Mobile"],
  ["Patient", "मरीज", "Patient"],
  ["Token", "टोकन", "Token"],
  ["Status", "स्थिति", "Status"],
  ["Email", "ईमेल", "Email"],
  ["Password", "पासवर्ड", "Password"],
  ["Role", "रोल", "Role"],
  ["Timing", "समय", "Timing"],
  ["Fees", "फ़ीस", "Fees"],
  ["Qualification", "योग्यता", "Qualification"],
  ["Notes", "नोट", "Notes"],
  ["Detail", "विवरण", "Detail"],
  ["Stock", "स्टॉक", "Stock"],
  ["Item", "आइटम", "Item"],
  ["Online", "ऑनलाइन", "Online"],
  ["Call:", "कॉल:", "Call:"],
  ["Call", "कॉल", "Call"],
  ["Sab", "सभी", "All"],
  ["Walk-in", "वॉक-इन", "Walk-in"],
  ["Online Appointment", "ऑनलाइन अपॉइंटमेंट", "Online Appointment"],
  ["Patient naam", "मरीज का नाम", "Patient name"],
  ["Staff naam", "स्टाफ का नाम", "Staff name"],
  ["Ward naam", "वार्ड का नाम", "Ward name"],
  ["Doctor naam", "डॉक्टर का नाम", "Doctor name"],
  ["Dawa / item naam", "दवा / आइटम का नाम", "Medicine / item name"],
  ["Email (login ke liye)", "ईमेल (लॉगिन के लिए)", "Email (for login)"],
  ["Abhi koi ward nahi hai.", "अभी कोई वार्ड नहीं है।", "There are no wards yet."],
  ["Samay", "समय", "Time"],
  ["role", "भूमिका", "Role"],
  ["Naam", "नाम", "Name"],
  ["sirf pending entry banti hai.", "सिर्फ़ लंबित एंट्री बनती है।", "only a pending entry is created."],
  ["Login chalu karne ke liye Admin ko Supabase Dashboard", "लॉगिन चालू करने के लिए एडमिन को Supabase Dashboard", "To activate login, the Admin must go to Supabase Dashboard"],
  ["me wahi email aur password banana hoga.", "में वही ईमेल और पासवर्ड बनाना होगा।", "and create the same email and password there."],
  ["Data load me dikkat:", "डेटा लोड में दिक्कत:", "Problem loading data:"],
  ["follow-up aaj ya peeche ke hain — patient ko call karo.", "फॉलो-अप आज या पीछे के हैं — मरीज को कॉल करें।", "follow-ups are due today or earlier — please call the patients."],
  ["Kul bakaya:", "कुल बकाया:", "Total outstanding:"],
  ["Kam stock seema", "कम स्टॉक सीमा", "Low stock limit"],
  ["Unit, jaise strip / bottle", "इकाई, जैसे स्ट्रिप / बोतल", "Unit, e.g. strip / bottle"],
  ["Stock badlo", "स्टॉक बदलें", "Change stock"],
    ["Bimari se Khoj", "बीमारी से खोज", "Search by Ailment"],
  ["Call Back", "कॉल बैक", "Call Back"],
  ["Emergency hai?", "आपातकाल है?", "Is it an emergency?"],
  ["Form ka intezaar na karein, turant call karein.", "फ़ॉर्म का इंतज़ार न करें, तुरंत कॉल करें।", "Do not wait for the form, call immediately."],
  ["Bimari / Dikkat se Doctor Khojein", "बीमारी / दिक्कत से डॉक्टर खोजें", "Find a Doctor by Ailment / Problem"],
  ["Apni dikkat likhein, hum sambandhit department ke doctor dikhayenge. Ye sirf raasta dikhata hai, bimari ki jaanch ya dawai ki salah nahi hai — pakki jaankari ke liye doctor ko dikhayein ya call karein.", "अपनी दिक्कत लिखें, हम संबंधित विभाग के डॉक्टर दिखाएँगे। यह सिर्फ़ रास्ता दिखाता है, बीमारी की जाँच या दवाई की सलाह नहीं है — पक्की जानकारी के लिए डॉक्टर को दिखाएँ या कॉल करें।", "Write your problem and we will show doctors from the related department. This only guides you; it is not a diagnosis or medicine advice — please see a doctor or call for confirmed information."],
  ["Aapki dikkat kya hai?", "आपकी दिक्कत क्या है?", "What is your problem?"],
  ["Jaise: pet dard, bukhar, chot, mahila dikkat, bachche ki dikkat", "जैसे: पेट दर्द, बुख़ार, चोट, महिला दिक्कत, बच्चे की दिक्कत", "For example: stomach pain, fever, injury, women's problem, child's problem"],
  ["Pet Dard", "पेट दर्द", "Stomach Pain"],
  ["Bukhar", "बुख़ार", "Fever"],
  ["Chot / Ghaav", "चोट / घाव", "Injury / Wound"],
  ["Mahila Dikkat", "महिला दिक्कत", "Women's Problem"],
  ["Bachche ki Dikkat", "बच्चे की दिक्कत", "Child's Problem"],
  ["Haddi / Jod Dard", "हड्डी / जोड़ दर्द", "Bone / Joint Pain"],
  ["Specialities — Hamari Sevaayein", "स्पेशलिटी — हमारी सेवाएँ", "Specialities — Our Services"],
  ["Suvidhayein aur Takneek", "सुविधाएँ और तकनीक", "Facilities and Technology"],
  ["Hospital ki suvidhaon ki jaankari. Kisi khaas suvidha ki pakki jaankari ke liye call karein.", "अस्पताल की सुविधाओं की जानकारी। किसी खास सुविधा की पक्की जानकारी के लिए कॉल करें।", "Information about hospital facilities. Please call for confirmed information about any specific facility."],
  ["Patient Stories — Mareezon ke Anubhav", "पेशेंट स्टोरीज़ — मरीजों के अनुभव", "Patient Stories"],
  ["Request Call Back — Hum Aapko Call Karenge", "कॉल बैक का अनुरोध — हम आपको कॉल करेंगे", "Request a Call Back — We Will Call You"],
  ["Naam aur mobile number dein, hospital se aapko call kiya jayega. Emergency me call back ka intezaar na karein, seedha call karein.", "नाम और मोबाइल नंबर दें, अस्पताल से आपको कॉल किया जाएगा। आपातकाल में कॉल बैक का इंतज़ार न करें, सीधा कॉल करें।", "Give your name and mobile number and the hospital will call you. In an emergency, do not wait for a call back — call directly."],
  ["Aapka naam", "आपका नाम", "Your name"],
  ["Kis baare me call chahiye?", "किस बारे में कॉल चाहिए?", "What should we call you about?"],
  ["Jaise: appointment, fees, report ki jaankari...", "जैसे: अपॉइंटमेंट, फ़ीस, रिपोर्ट की जानकारी...", "For example: appointment, fees, report information..."],
  ["Main sahmat hoon ki hospital mujhe is number par call kar sake.", "मैं सहमत हूँ कि अस्पताल मुझे इस नंबर पर कॉल कर सके।", "I agree that the hospital may call me on this number."],
  ["📞 Call Back Ke Liye Bhejo", "📞 कॉल बैक के लिए भेजें", "📞 Send Call Back Request"],
  ["📞 Request Call Back", "📞 कॉल बैक का अनुरोध", "📞 Request Call Back"],
  ["Get Directions — Raasta aur Sampark", "रास्ता और संपर्क", "Get Directions — Route and Contact"],
  ["Barabanki, Uttar Pradesh", "बाराबंकी, उत्तर प्रदेश", "Barabanki, Uttar Pradesh"],
  ["Barabanki", "बाराबंकी", "Barabanki"]
];
let I18N_PAIRS = [];
const translateCache = new Map();
function buildI18nPairs() {
  I18N_PAIRS = I18N
    .map((e) => [e[0], LANG === "hi" ? e[1] : e[2]])
    .filter((p) => p[0] && p[1] && p[0] !== p[1])
    .sort((a, b) => b[0].length - a[0].length);
  translateCache.clear();
}
buildI18nPairs();
function translateText(s) {
  const key = String(s == null ? "" : s);
  if (translateCache.has(key)) return translateCache.get(key);
  let out = key;
  for (const [from, to] of I18N_PAIRS) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  translateCache.set(key, out);
  return out;
}
/* Har text ka asal (Hinglish) roop yaad rakho, taaki bhasha bina
   page reload kiye Hindi <-> English baar-baar badli ja sake. */
const origText = new WeakMap(); // node -> {orig, applied}
const origAttr = new WeakMap(); // el -> {placeholder:{orig,applied}, title:{...}}
let i18nApplying = false;
function applyI18n(root) {
  if (i18nApplying || !root) return;
  i18nApplying = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || p.closest("script,style,code,[data-no-i18n]")) return NodeFilter.FILTER_REJECT;
        return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const opt = n.parentElement.closest("option");
      if (opt && opt.getAttribute("value") === null) opt.value = opt.textContent;
      let rec = origText.get(n);
      if (!rec) { rec = { orig: n.nodeValue, applied: null }; origText.set(n, rec); }
      else if (rec.applied !== null && n.nodeValue !== rec.applied) rec.orig = n.nodeValue;
      const tr = translateText(rec.orig);
      if (tr !== n.nodeValue) n.nodeValue = tr;
      rec.applied = tr;
    });
    root.querySelectorAll("[placeholder],[title]").forEach((el) => {
      if (el.closest("[data-no-i18n]")) return;
      let recs = origAttr.get(el);
      if (!recs) { recs = {}; origAttr.set(el, recs); }
      ["placeholder", "title"].forEach((attr) => {
        const v = el.getAttribute(attr);
        if (!v) return;
        let rec = recs[attr];
        if (!rec) { rec = { orig: v, applied: null }; recs[attr] = rec; }
        else if (rec.applied !== null && v !== rec.applied) rec.orig = v;
        const tr = translateText(rec.orig);
        if (tr !== v) el.setAttribute(attr, tr);
        rec.applied = tr;
      });
    });
  } finally { i18nApplying = false; }
}
const ORIG_TITLE = document.title;
function updateLangButtons() {
  document.querySelectorAll("[data-lang]").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === LANG);
    b.setAttribute("aria-pressed", b.dataset.lang === LANG ? "true" : "false");
  });
}
/* Form me bhari jaankari bhasha badalne par na ude */
function preserveFormValues(container, rerender) {
  if (!container) { rerender(); return; }
  const saved = [];
  container.querySelectorAll("input,select,textarea").forEach((el, i) => {
    saved.push({ i, name: el.name || "", id: el.id || "", type: el.type || "",
      value: el.value, checked: !!el.checked });
  });
  rerender();
  const els = container.querySelectorAll("input,select,textarea");
  saved.forEach((s) => {
    let el = null;
    els.forEach((c, i) => {
      if (!el && ((s.id && c.id === s.id) ||
        (s.name && c.name === s.name && c.type === s.type && i === s.i))) el = c;
    });
    if (!el) return;
    if (s.type === "checkbox" || s.type === "radio") el.checked = s.checked;
    else if (s.value) el.value = s.value;
  });
}
/* Bhasha bina reload ke badlo — page turant usi bhasha me dikhega,
   database ya CDN ka intezaar bilkul nahi. */
function setLanguage(lang) {
  if (lang !== "hi" && lang !== "en") return;
  if (lang === LANG) return;
  LANG = lang;
  try { localStorage.setItem("anvi_lang", lang); } catch (e) {}
  buildI18nPairs();
  document.documentElement.lang = LANG;
  document.title = translateText(ORIG_TITLE);
  updateLangButtons();
  applyI18n(document.body);
  renderPublic();
  updateChatLang();
  applyI18n(document.body);
  if (profile && !$("#dashView").classList.contains("hidden")) {
    renderSideNav();
    preserveFormValues($("#dashContent"), renderSection);
    applyI18n(document.body);
  }
}
const _nativeAlert = window.alert.bind(window);
const _nativeConfirm = window.confirm.bind(window);
window.alert = (msg) => _nativeAlert(translateText(msg));
window.confirm = (msg) => _nativeConfirm(translateText(msg));

const DEMO_DOCTORS = [
  { id: "demo-1", name: "Dr. Pawan Kumar Yadav", department: "Surgery", timing: "", fees: null, is_demo: false },
  { id: "demo-2", name: "DEMO Doctor — General", department: "General", timing: "", fees: null, is_demo: true },
  { id: "demo-3", name: "DEMO Doctor — Mahila", department: "Mahila (Gynecology)", timing: "", fees: null, is_demo: true },
  { id: "demo-4", name: "DEMO Doctor — Bachche", department: "Bachche (Pediatrics)", timing: "", fees: null, is_demo: true }
];
const DEMO_DEPTS = ["Surgery", "General", "Mahila (Gynecology)", "Bachche (Pediatrics)"];


/* ---------- Professional Billing ---------- */
const L = (hi, en) => (LANG === "hi" ? hi : en);
const billMoney = (n) => "₹" + Number(n || 0).toLocaleString("en-IN",
  { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
function billItems(b) {
  if (Array.isArray(b.items) && b.items.length)
    return b.items.map((i) => ({ name: String(i.name || ""), qty: num(i.qty) || 1, rate: num(i.rate) }));
  return [{ name: b.notes || L("अस्पताल सेवा", "Hospital services"), qty: 1, rate: num(b.amount) + num(b.discount) }];
}
function billPayments(b) {
  if (Array.isArray(b.payments))
    return b.payments.map((x) => ({ date: x.date || b.bill_date, amount: num(x.amount), method: x.method || "", by: x.by || "" }));
  return num(b.paid_amount) > 0 ? [{ date: b.bill_date, amount: num(b.paid_amount), method: "", by: "" }] : [];
}
const billSubtotal = (b) => billItems(b).reduce((s, i) => s + i.qty * i.rate, 0);
const billNet = (b) => Math.max(0, billSubtotal(b) - num(b.discount));
const billPaid = (b) => billPayments(b).reduce((s, x) => s + x.amount, 0);
const billDue = (b) => Math.max(0, billNet(b) - billPaid(b));
const billCancelled = (b) => b.is_cancelled === true || b.status === "cancelled";
/* Status hamesha hisaab se: galat Paid kabhi nahi dikhega */
function billStatusKey(b) {
  if (billCancelled(b)) return "cancelled";
  if (billDue(b) <= 0.005) return "paid";
  return billPaid(b) > 0 ? "partial" : "pending";
}
function billStatusLabel(b) {
  return { paid: L("भुगतान हो गया", "Paid"),
    partial: L("आंशिक भुगतान", "Partially Paid"),
    pending: L("भुगतान बाकी", "Unpaid"),
    cancelled: L("रद्द", "Cancelled") }[billStatusKey(b)];
}
/* Bill number format: YYYYMMDD + A + us din ka kram, jaise 20261222A01.
   Asal number database trigger deta hai; SQL na chala ho to yahan
   usi din ke bills gin kar waisa hi number dikhta hai. */
const billNoLabel = (b) => {
  if (b.bill_no) return String(b.bill_no);
  const day = String(b.bill_date || todayStr()).replace(/-/g, "");
  const sameDay = dashData.bills
    .filter((x) => x.bill_date === b.bill_date)
    .sort((x, y) => String(x.created_at || "").localeCompare(String(y.created_at || "")));
  const idx = Math.max(0, sameDay.findIndex((x) => x.id === b.id));
  return day + "A" + String(idx + 1).padStart(2, "0");
};
function billDateTime(b) {
  const d = b.created_at ? new Date(b.created_at) : new Date((b.bill_date || todayStr()) + "T00:00:00");
  if (isNaN(d)) return esc(b.bill_date || "");
  return d.toLocaleString(LANG === "hi" ? "hi-IN" : "en-IN",
    { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
}
const PAY_METHODS = ["Cash", "UPI", "Card", "Bank Transfer"];
const payMethodLabel = (m) => ({ Cash: L("नकद", "Cash"), UPI: "UPI",
  Card: L("कार्ड", "Card"), "Bank Transfer": L("बैंक ट्रांसफर", "Bank Transfer") }[m] || m || "—");
const genderLabel = (g) => ({ Male: L("पुरुष", "Male"), Female: L("महिला", "Female"),
  Other: L("अन्य", "Other") }[g] || g || "");
let billReportDate = todayStr();

/* Shuruaat me sirf asal doctor ka card turant dikhe; database se
   asal list aate hi badal jayegi. DEMO card public ko nahi dikhega. */
let doctors = [DEMO_DOCTORS[0]];
let departments = DEMO_DEPTS.slice();
let session = null;      // supabase session
let profile = null;      // {full_name, role, is_active}
let dashData = { appointments: [], offers: [], wards: [], pharmacy: [], bills: [], staff: [] };
let editing = {}; // {bill:id, ward:id, doctor:id, appt:id, staff:id}
let activeSection = "dashboard";
let apptFilter = { range: "today", dept: "all" };
let apptSearch = "", billSearch = "", dashError = "", dashUpdatedAt = null;
let doctorQuery = "", deptsFromDb = false, ailmentQuery = "";
/* Admin-editable website content (site_content table). Table na ho
   to ye default dikhenge — jhootha number/dava kabhi nahi. */
let siteContent = { address: "", statsNote: "", facilities: [], stories: [] };
let contentTableReady = false;

/* Role ke hisaab se kaun se page dikhein (asal rok Supabase RLS lagata hai) */
const ROLE_SECTIONS = {
  admin:     ["dashboard", "appointments", "doctors", "offers", "wards", "pharmacy", "billing", "staff", "content", "admin"],
  doctor:    ["dashboard", "appointments", "offers"],
  reception: ["dashboard", "appointments", "offers", "wards"],
  nurse:     ["dashboard", "appointments", "offers", "wards"],
  pharmacy:  ["dashboard", "offers", "pharmacy"],
  billing:   ["dashboard", "offers", "billing"]
};
const ROLE_LABEL = { admin:"Admin", doctor:"Doctor", reception:"Receptionist", nurse:"Nurse", pharmacy:"Pharmacy", billing:"Billing" };
const SECTION_LABEL = {
  dashboard: "Dashboard", appointments: "Appointments", doctors: "Doctors",
  offers: "Offers (Staff)", wards: "Wards & Beds", pharmacy: "Pharmacy",
  billing: "Billing", staff: "Staff", content: "Website Content", admin: "Admin — Sab Badlo"
};

function show(view) {
  ["publicView", "loginView", "dashView"].forEach((id) =>
    $("#" + id).classList.toggle("hidden", id !== view));
  $("#navLoginBtn").classList.toggle("hidden", !!session);
  $("#navDashBtn").classList.toggle("hidden", !session);
  $("#navLogoutBtn").classList.toggle("hidden", !session);
  window.scrollTo({ top: 0 });
}

/* ---------- Public data ---------- */
function publicDoctors() {
  /* DEMO doctor database me rahenge (admin me dikhenge), lekin mareez ko
     public page par nahi dikhne chahiye. */
  return doctors.filter((d) => d && d.is_active !== false && !d.is_demo && !/^demo/i.test(String(d.name || "")));
}
function docInitials(name) {
  return String(name || "?").replace(/^dr\.?\s*/i, "").split(/\s+/)
    .slice(0, 2).map((w) => (w[0] || "").toUpperCase()).join("") || "?";
}
const DEPT_ICON = [[/surgery|shailya/i, "🩺"], [/mahila|gyne|stri/i, "🤱"],
  [/bachche|pedia|shishu/i, "🧒"], [/general|md|medicine/i, "💊"],
  [/haddi|ortho/i, "🦴"], [/aankh|eye|ophth/i, "👁️"], [/daant|dental/i, "🦷"],
  [/dil|cardio/i, "❤️"], [/emergency/i, "🚑"]];
const deptIcon = (d) => (DEPT_ICON.find(([re]) => re.test(d)) || [null, "🏥"])[1];

function renderPublic() {
  const pubDocs = publicDoctors();
  const q = doctorQuery.trim().toLowerCase();
  const shown = q ? pubDocs.filter((d) =>
    (String(d.name) + " " + String(d.department) + " " + String(d.qualification || ""))
      .toLowerCase().includes(q)) : pubDocs;
  const dc = $("#doctorCount");
  if (dc) dc.textContent = q ? shown.length + " doctor dikh rahe hain" : "";
  /* Koi asal doctor na dikhe to khaali jagah nahi — call ka raasta dikhao */
  $("#doctorGrid").innerHTML = shown.length ? shown.map((doc) => `
    <article class="card doctor-card">
      <div class="doc-head">
        <span class="doc-avatar" aria-hidden="true">${esc(docInitials(doc.name))}</span>
        <div>
          <h3>${esc(doc.name)}</h3>
          <span class="chip">${esc(doc.department)}</span>
          ${doc.is_demo ? '<span class="chip demo">DEMO</span>' : ""}
        </div>
      </div>
      <div class="doc-meta">
        ${doc.qualification ? `<p class="muted">🎓 ${esc(doc.qualification)}</p>` : ""}
        <p class="doc-fact">🕐 ${doc.timing ? "OPD Timing: " + esc(doc.timing) : "OPD Timing jald update hogi"}</p>
        <p class="doc-fact">💰 ${doc.fees != null ? "Fees: " + money(doc.fees) : "Fees jald update hogi — jaankari ke liye call karein"}</p>
      </div>
      <p class="doc-actions">
        <a class="btn btn-primary btn-small" href="#appointment" data-book-doc="${esc(doc.id)}" data-book-dept="${esc(doc.department)}">Appointment Book Karo</a>
        <a class="btn btn-call btn-small" href="tel:${esc(CFG.PHONE_1 || "8840466534")}">Call Karein</a>
      </p>
    </article>`).join("")
    : (q
      ? `<article class="card doctor-card"><p class="muted">Koi doctor nahi mila — naam badal kar khojein ya call karein.</p>
         <p style="margin-top:12px"><a class="btn btn-call btn-small" href="tel:${esc(CFG.PHONE_1 || "8840466534")}">Call: ${esc(CFG.PHONE_1 || "8840466534")}</a></p></article>`
      : `<article class="card doctor-card"><p class="muted">Doctor ki jaankari jald update hogi — appointment ke liye call karein.</p>
         <p style="margin-top:12px"><a class="btn btn-call btn-small" href="tel:${esc(CFG.PHONE_1 || "8840466534")}">Call: ${esc(CFG.PHONE_1 || "8840466534")}</a></p></article>`);
  const deptSel = $("#deptSelect"), docSel = $("#doctorSelect");
  const prevDept = deptSel.value, prevDoc = docSel.value;
  /* Doctor ka department dropdown me hamesha ho (jaise MD), warna
     card se booking par galat department chala jayega */
  const allDepts = departments.slice();
  pubDocs.forEach((d) => {
    if (d.department && !allDepts.includes(d.department)) allDepts.push(d.department);
  });
  deptSel.innerHTML = allDepts.map((d) => `<option>${esc(d)}</option>`).join("");
  docSel.innerHTML = '<option value="">Koi bhi / baad me tay hoga</option>' +
    pubDocs.map((doc) => `<option value="${esc(doc.id)}">${esc(doc.name)} (${esc(doc.department)})</option>`).join("");
  if (prevDept && allDepts.includes(prevDept)) deptSel.value = prevDept;
  if (prevDoc && pubDocs.some((d) => String(d.id) === prevDoc)) docSel.value = prevDoc;
  /* Sevaayein: database ke chalu department hi dikhao; database na
     aaya ho to sirf woh department jisme asal doctor hai — jhoothi
     seva ka dava kabhi nahi. */
  const svcDepts = deptsFromDb ? allDepts
    : [...new Set(pubDocs.map((d) => d.department).filter(Boolean))];
  const svc = $("#serviceGrid");
  if (svc) svc.innerHTML = svcDepts.length ? svcDepts.map((d) => {
    const n = pubDocs.filter((x) => x.department === d).length;
    return `<article class="card service-card">
      <span class="service-icon" aria-hidden="true">${deptIcon(d)}</span>
      <h3>${esc(d)}</h3>
      <p class="muted">${n ? n + " doctor uplabdh" : "Jaankari ke liye call karein"}</p>
      <p><a class="btn btn-primary btn-small" href="#appointment" data-book-doc="" data-book-dept="${esc(d)}">Is department me appointment lo</a></p>
    </article>`;
  }).join("") : "";
  document.querySelectorAll("[data-book-doc]").forEach((a) =>
    a.addEventListener("click", () => {
      if (allDepts.includes(a.dataset.bookDept)) deptSel.value = a.dataset.bookDept;
      if (pubDocs.some((d) => String(d.id) === a.dataset.bookDoc))
        docSel.value = a.dataset.bookDoc;
    }));
  renderStatsAndContent(pubDocs, svcDepts);
}

/* ---------- Medanta-style feature: stats, khoj, suvidha, stories ----------
   Sirf feature ka idea liya gaya hai, text/photo copy nahi. Number
   asal data se aate hain; admin Website Content page se badal sakta hai. */
const AILMENT_MAP = [
  { keys: ["pet", "stomach", "appendix", "hernia", "gall", "pitta", "chot", "ghaav", "ghav", "injury", "wound", "operation", "surgery", "shailya", "phoda", "ganth"],
    depts: ["surgery", "shailya", "general", "md"] },
  { keys: ["bukhar", "fever", "sardi", "khansi", "cough", "kamzori", "sugar", "diabetes", "bp", "blood pressure", "thyroid"],
    depts: ["md", "general", "medicine"] },
  { keys: ["mahila", "garbh", "pregnan", "period", "stri", "gyne", "bachcha hone", "delivery"],
    depts: ["mahila", "gyne", "stri"] },
  { keys: ["bachcha", "bachche", "child", "shishu", "pedia", "baccha"],
    depts: ["bachche", "pedia", "shishu", "general", "md"] },
  { keys: ["haddi", "bone", "jod", "joint", "kamar", "ghutna", "ortho", "fracture"],
    depts: ["haddi", "ortho", "surgery"] },
  { keys: ["aankh", "eye", "daant", "dental", "kaan", "ear", "naak", "gala", "ent"],
    depts: ["aankh", "eye", "daant", "dental", "ent", "general", "md"] },
  { keys: ["dil", "heart", "cardio", "seene", "chest"],
    depts: ["dil", "cardio", "md", "general"] }
];
function ailmentDoctors(q) {
  const text = String(q || "").toLowerCase();
  if (!text.trim()) return null;
  const pubDocs = publicDoctors();
  const direct = pubDocs.filter((d) =>
    (String(d.name) + " " + String(d.department) + " " + String(d.qualification || ""))
      .toLowerCase().includes(text.trim()));
  if (direct.length) return direct;
  const hit = AILMENT_MAP.find((m) => m.keys.some((k) => text.includes(k)));
  if (!hit) return [];
  return pubDocs.filter((d) =>
    hit.depts.some((k) => String(d.department || "").toLowerCase().includes(k)));
}
function renderAilmentResults() {
  const box = $("#ailmentResults");
  if (!box) return;
  const q = ailmentQuery.trim();
  if (!q) { box.innerHTML = ""; return; }
  const docs = ailmentDoctors(q);
  if (!docs.length) {
    box.innerHTML = `<p class="muted">${L("Is dikkat ke liye website par pakka doctor nahi mila. Kripya call karke jaankari lein — galat raasta nahi dikhayenge.",
      "No confirmed doctor was found on the website for this problem. Please call for information — we will not show a wrong direction.")}</p>
      <p><a class="btn btn-call btn-small" href="tel:${esc(CFG.PHONE_1 || "8840466534")}">${L("कॉल करें", "Call")}: ${esc(CFG.PHONE_1 || "8840466534")}</a></p>`;
    return;
  }
  box.innerHTML = `<p class="khoj-found">${L("Sambandhit doctor:", "Related doctor(s):")}</p>` +
    docs.map((doc) => `<div class="khoj-doc">
      <span class="doc-avatar" aria-hidden="true">${esc(docInitials(doc.name))}</span>
      <div class="khoj-doc-info"><strong>${esc(doc.name)}</strong>
        <span class="chip">${esc(doc.department)}</span>
        <span class="muted">${doc.timing ? "🕐 " + esc(doc.timing) : ""}${doc.fees != null ? " · 💰 " + money(doc.fees) : ""}</span>
      </div>
      <a class="btn btn-primary btn-small" href="#appointment" data-book-doc="${esc(doc.id)}" data-book-dept="${esc(doc.department)}">${L("अपॉइंटमेंट बुक करें", "Book Appointment")}</a>
    </div>`).join("");
  box.querySelectorAll("[data-book-doc]").forEach((a) =>
    a.addEventListener("click", () => {
      const deptSel = $("#deptSelect"), docSel = $("#doctorSelect");
      if (deptSel && [...deptSel.options].some((o) => o.value === a.dataset.bookDept))
        deptSel.value = a.dataset.bookDept;
      if (docSel) docSel.value = a.dataset.bookDoc;
    }));
}
function renderStatsAndContent(pubDocs, svcDepts) {
  const stats = $("#statsGrid");
  if (stats) {
    const timings = pubDocs.map((d) => d.timing).filter(Boolean);
    const timeText = siteContent.statsNote ||
      (timings.length ? timings[0] : L("समय के लिए कॉल करें", "Call for timings"));
    stats.innerHTML = [
      [String(pubDocs.length || "—"), L("डॉक्टर", "Doctors"), "🩺"],
      [String(new Set(pubDocs.map((d) => d.department).filter(Boolean)).size || "—"), L("विभाग / स्पेशलिटी", "Departments / Specialities"), "🏥"],
      [timeText, L("OPD समय", "OPD Timing"), "🕐"],
      ["2", L("संपर्क नंबर", "Contact Numbers"), "📞"]
    ].map(([num, lbl, icon]) => `<div class="stat-card">
      <span class="stat-icon" aria-hidden="true">${icon}</span>
      <strong>${esc(num)}</strong><span>${esc(lbl)}</span></div>`).join("");
  }
  const fac = $("#facilityGrid");
  if (fac) {
    const list = (siteContent.facilities || []).filter(Boolean);
    const shown = list.length ? list : [
      L("ऑनलाइन अपॉइंटमेंट और टोकन सिस्टम", "Online appointment and token system"),
      L("कॉल और Instagram DM पर संपर्क", "Contact by call and Instagram DM"),
      L("Google Maps पर अस्पताल का रास्ता", "Hospital directions on Google Maps"),
      L("हिंदी / English दोनों में वेबसाइट", "Website in Hindi and English")
    ];
    fac.innerHTML = shown.map((f, i) => `<article class="card facility-card">
      <span class="service-icon" aria-hidden="true">${["🔬", "🛏️", "💊", "🚑", "🩻", "🧪"][i % 6]}</span>
      <h3>${esc(f)}</h3></article>`).join("");
  }
  const story = $("#storyGrid");
  if (story) {
    const list = (siteContent.stories || []).filter((x) => x && (x.text || x.name));
    story.innerHTML = list.length ? list.map((x) => `<article class="card story-card">
        <span class="story-quote" aria-hidden="true">❝</span>
        <p>${esc(x.text || "")}</p>
        ${x.name ? `<strong>— ${esc(x.name)}</strong>` : ""}
      </article>`).join("")
      : `<article class="card story-card story-empty"><p class="muted">${L("मरीजों के अनुभव जल्द यहाँ आएँगे।", "Patient experiences will appear here soon.")}</p></article>`;
  }
  const addr = $("#hospitalAddress");
  if (addr && siteContent.address) addr.textContent = siteContent.address;
  renderAilmentResults();
}

/* Request Call Back: appointments table me hi save hota hai
   (source=phone), staff ko Appointments page par dikhta hai. */
async function submitCallback(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const msg = $("#callbackMsg");
  const btn = ev.target.querySelector('button[type="submit"]');
  if (btn && btn.disabled) return;
  if (String(f.get("website_url") || "")) return;
  const phoneDigits = cleanPhone(f.get("phone"));
  if (!validPhone(phoneDigits)) {
    msg.className = "form-msg err";
    msg.textContent = L("सही 10 अंक का मोबाइल नंबर डालें।", "Please enter a correct 10-digit mobile number.");
    return;
  }
  if (!f.get("consent")) {
    msg.className = "form-msg err";
    msg.textContent = L("पहले सहमति पर टिक करें।", "Please tick the consent box first.");
    return;
  }
  const payload = {
    patient_name: String(f.get("patient_name") || "").trim(),
    age: null, phone: phoneDigits, department: "General", doctor_id: null,
    preferred_date: todayStr(), preferred_time: "",
    problem: "CALLBACK REQUEST: " + String(f.get("problem") || "").trim(),
    source: "phone", status: "pending", token_no: makeToken()
  };
  msg.className = "form-msg"; msg.textContent = L("भेज रहे हैं...", "Sending...");
  if (btn) btn.disabled = true;
  if (CONFIGURED && !sb) await sbReady;
  let error = null;
  if (sb) {
    for (let attempt = 0; attempt < 3; attempt++) {
      ({ error } = await sb.from("appointments").insert(payload));
      if (!error) break;
      if (!(error.code === "23505" || /duplicate|unique/i.test(String(error.message || "")))) break;
      payload.token_no = makeToken();
    }
  } else if (CONFIGURED) error = new Error("no-db");
  else {
    const list = JSON.parse(localStorage.getItem("anvi_demo_appts") || "[]");
    list.push({ ...payload, id: "demo-" + Date.now(), created_at: new Date().toISOString() });
    localStorage.setItem("anvi_demo_appts", JSON.stringify(list));
  }
  if (btn) btn.disabled = false;
  if (error) {
    msg.className = "form-msg err";
    msg.textContent = L("Call back request save nahi hui. Kripya seedha call karein: ",
      "Call back request could not be saved. Please call directly: ") + (CFG.PHONE_1 || "8840466534");
    return;
  }
  msg.className = "form-msg ok";
  msg.textContent = L("धन्यवाद! आपकी call back request मिल गई है। अस्पताल से आपको कॉल किया जाएगा।",
    "Thank you! Your call back request has been received. The hospital will call you.");
  ev.target.reset();
}

/* Admin: website content edit (stats note, address, facilities, stories) */
function viewContent() {
  const fac = (siteContent.facilities || []).join("\n");
  const stories = (siteContent.stories || [])
    .map((x) => (x.name || "") + " | " + (x.text || "")).join("\n");
  return `<h2>Website Content — Admin Edit</h2>
    <p class="muted">Yahan se homepage ke stats note, poora address,
    suvidhayein (Facilities) aur Patient Stories badlein. Doctor aur
    department ki ginti asal data se apne aap aati hai.
    ${contentTableReady ? "" : "<strong>Note:</strong> site_content table abhi database me nahi hai — pehle <code>site-content-migration.sql</code> Supabase SQL Editor me chalao, tabhi save hoga. Tab tak website par default jaankari dikhegi."}</p>
    <form id="contentForm" class="edit-form">
      <label>Poora address (Get Directions me dikhega)
        <input name="address" value="${esc(siteContent.address || "")}" placeholder="Jaise: Deviganj, Barabanki, Uttar Pradesh">
      </label>
      <label>Stats band — OPD samay wala text
        <input name="statsNote" value="${esc(siteContent.statsNote || "")}" placeholder="Jaise: Subah 10 – Raat 10">
      </label>
      <label style="grid-column:1/-1">Suvidhayein / Facilities (har line me ek)
        <textarea name="facilities" rows="5" placeholder="Ek line me ek suvidha likhein">${esc(fac)}</textarea>
      </label>
      <label style="grid-column:1/-1">Patient Stories (har line: Naam | Anubhav)
        <textarea name="stories" rows="5" placeholder="Naam | Mareez ka anubhav">${esc(stories)}</textarea>
      </label>
      <div class="row-btns"><button class="btn btn-primary" type="submit">Content Save Karo</button></div>
      <p id="contentMsg" class="form-msg" role="status"></p>
    </form>`;
}

async function loadPublic() {
  /* Pehle turant dikhao (fallback doctors), fir database se asal list lao.
     Database slow ho to page atka hua nahi lagega. */
  renderPublic();
  if (!sb) return;
  try {
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), 4000));
    const [d, dep] = await Promise.race([Promise.all([
      sb.from("doctors").select("*").order("sort_order"),
      sb.from("departments").select("*").eq("is_active", true).order("name")
    ]), timeout]);
    if (!d.error && d.data && d.data.length) doctors = d.data;
    if (!dep.error && dep.data && dep.data.length) { departments = dep.data.map((x) => x.name); deptsFromDb = true; }
    try {
      const c = await sb.from("site_content").select("value").eq("key", "home").maybeSingle();
      if (!c.error) { contentTableReady = true;
        if (c.data && c.data.value) siteContent = { ...siteContent, ...c.data.value }; }
    } catch (e) { /* table na ho to default content chalega */ }
    renderPublic();
  } catch (e) { /* fallback list pehle se dikh rahi hai */ }
}

function makeToken() {
  return "ANVI-" + localDateStr(new Date()).slice(2).replace(/-/g, "") +
    "-" + Math.floor(1000 + Math.random() * 9000);
}

async function submitAppointment(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const msg = $("#apptMsg");
  const submitBtn = ev.target.querySelector('button[type="submit"]');
  if (submitBtn && submitBtn.disabled) return;
  if (String(f.get("website_url") || "")) return; /* spam bot ke liye jaal */
  const phoneDigits = cleanPhone(f.get("phone"));
  if (!validPhone(phoneDigits)) {
    msg.className = "form-msg err";
    msg.textContent = "Sahi 10 ank ka mobile number daalein.";
    return;
  }
  const ageVal = f.get("age") ? Number(f.get("age")) : null;
  if (ageVal != null && (!isFinite(ageVal) || !Number.isInteger(ageVal) ||
      ageVal < 0 || ageVal > 120)) {
    msg.className = "form-msg err";
    msg.textContent = "Umar sahi daalein (0 se 120 saal).";
    return;
  }
  const maxDate = new Date(); maxDate.setDate(maxDate.getDate() + 90);
  if (String(f.get("preferred_date") || "") < todayStr()) {
    msg.className = "form-msg err";
    msg.textContent = "Tareekh aaj ya aage ki chunein, purani tareekh nahi chalegi.";
    return;
  }
  if (String(f.get("preferred_date") || "") > localDateStr(maxDate)) {
    msg.className = "form-msg err";
    msg.textContent = "Appointment sirf aaj se 90 din ke andar ki tareekh par milegi.";
    return;
  }
  if (!f.get("consent")) {
    msg.className = "form-msg err";
    msg.textContent = "Pehle privacy sahmati (consent) par tick karein.";
    return;
  }
  const chosenDoc = publicDoctors().find(
    (d) => String(d.id) === String(f.get("doctor_id") || ""));
  const payload = {
    patient_name: String(f.get("patient_name") || "").trim(),
    age: f.get("age") ? Number(f.get("age")) : null,
    phone: phoneDigits,
    department: (chosenDoc && chosenDoc.department) ||
      String(f.get("department") || "General"),
    doctor_id: isUuid(f.get("doctor_id")) ? String(f.get("doctor_id")) : null,
    preferred_date: String(f.get("preferred_date") || todayStr()),
    preferred_time: String(f.get("preferred_time") || ""),
    problem: String(f.get("problem") || "").trim(),
    source: "website", status: "pending", token_no: makeToken()
  };
  msg.className = "form-msg"; msg.textContent = "Bhej rahe hain...";
  if (submitBtn) submitBtn.disabled = true;
  if (CONFIGURED && !sb) await sbReady;
  if (CONFIGURED && !sb) {
    msg.className = "form-msg err";
    msg.textContent = "Booking save nahi hui. Kripya call karein: " + CFG.PHONE_1;
    if (submitBtn) submitBtn.disabled = false;
    return;
  }
  if (sb) {
    /* Token database me unique hai — takraav ho to naya token banakar
       dobara koshish, taaki mareez ki booking bina wajah na ruke */
    let error = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      ({ error } = await sb.from("appointments").insert(payload));
      if (!error) break;
      const dup = error.code === "23505" ||
        /duplicate|unique/i.test(String(error.message || ""));
      if (!dup) break;
      payload.token_no = makeToken();
    }
    if (error) {
      msg.className = "form-msg err";
      msg.textContent = "Booking save nahi hui. Kripya call karein: " + CFG.PHONE_1;
      /* error ki detail console me nahi — patient data leak na ho */
      if (submitBtn) submitBtn.disabled = false;
      return;
    }
  } else {
    const list = JSON.parse(localStorage.getItem("anvi_demo_appts") || "[]");
    list.push({ ...payload, id: "demo-" + Date.now(), created_at: new Date().toISOString() });
    localStorage.setItem("anvi_demo_appts", JSON.stringify(list));
  }
  msg.className = "form-msg ok";
  msg.textContent = "Appointment mil gayi. Aapka token: " + payload.token_no +
    ". Hospital se call karke samay pakka kiya jayega.";
  showTokenActions(payload);
  ev.target.reset();
  const di = $("[name=preferred_date]", ev.target);
  di.value = todayStr(); di.min = todayStr();
  const mx = new Date(); mx.setDate(mx.getDate() + 90); di.max = localDateStr(mx);
  if (submitBtn) submitBtn.disabled = false;
}

/* Token milne ke baad: copy, WhatsApp share aur calendar me jodo */
function showTokenActions(payload) {
  let box = $("#tokenActions");
  if (!box) {
    box = document.createElement("div");
    box.id = "tokenActions"; box.className = "token-actions";
    $("#apptMsg").after(box);
  }
  const shareText = L("Anvi Hospital appointment token: ", "Anvi Hospital appointment token: ") +
    payload.token_no + " · " + payload.preferred_date +
    (payload.preferred_time ? " " + payload.preferred_time : "");
  box.innerHTML =
    '<button type="button" class="btn btn-small" id="copyTokenBtn">' +
      L("टोकन कॉपी करें", "Copy Token") + "</button>" +
    '<a class="btn btn-small" target="_blank" rel="noopener" href="https://wa.me/?text=' +
      encodeURIComponent(shareText) + '">' + L("WhatsApp पर भेजें", "Share on WhatsApp") + "</a>" +
    '<button type="button" class="btn btn-small" id="icsBtn">' +
      L("कैलेंडर में जोड़ें", "Add to Calendar") + "</button>";
  $("#copyTokenBtn").addEventListener("click", async (e) => {
    try { await navigator.clipboard.writeText(payload.token_no);
      e.target.textContent = L("कॉपी हो गया ✓", "Copied ✓");
    } catch (err) { e.target.textContent = payload.token_no; }
  });
  $("#icsBtn").addEventListener("click", () => {
    const d = payload.preferred_date.replace(/-/g, "");
    const t = (payload.preferred_time || "10:00").replace(":", "") + "00";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Anvi Hospital//EN",
      "BEGIN:VEVENT", "UID:" + payload.token_no + "@anvi-hospital",
      "DTSTAMP:" + d + "T" + t, "DTSTART:" + d + "T" + t,
      "SUMMARY:Anvi Hospital Appointment " + payload.token_no,
      "LOCATION:Anvi Hospital & Surgical Centre, Barabanki",
      "DESCRIPTION:Token " + payload.token_no + ". Call: " + (CFG.PHONE_1 || ""),
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "anvi-appointment-" + payload.token_no + ".ics";
    a.click(); URL.revokeObjectURL(a.href);
  });
}

/* ---------- Login / session ---------- */
async function refreshSession() {
  if (!sb) { session = null; profile = null; return; }
  const { data } = await sb.auth.getSession();
  session = data.session || null;
  profile = null;
  if (session) {
    const { data: p } = await sb.from("profiles").select("*").eq("id", session.user.id).single();
    profile = p || null;
  }
}

async function submitLogin(ev) {
  ev.preventDefault();
  const loginBtn = ev.target.querySelector('button[type="submit"]');
  if (loginBtn && loginBtn.disabled) return;
  if (loginBtn) loginBtn.disabled = true;
  try { await submitLoginInner(ev); }
  finally { if (loginBtn) loginBtn.disabled = false; }
}
async function submitLoginInner(ev) {
  const f = new FormData(ev.target);
  const msg = $("#loginMsg");
  msg.className = "form-msg";
  if (!CONFIGURED) {
    msg.className = "form-msg err";
    msg.textContent = "Supabase config abhi nahi dala hai, isliye asal login nahi chalega. README ke steps se config.js bharo.";
    return;
  }
  const chosenRole = String(f.get("role") || "");
  if (!chosenRole) {
    msg.className = "form-msg err";
    msg.textContent = "Pehle apna role chunein (Admin / Doctor / Receptionist / Nurse / Pharmacy / Billing).";
    return;
  }
  const lockUntil = +(sessionStorage.getItem("anvi_login_lock") || 0);
  if (Date.now() < lockUntil) {
    msg.className = "form-msg err";
    msg.textContent = "Bahut baar galat koshish hui. 5 minute baad dobara try karein.";
    return;
  }
  msg.textContent = "Login ho raha hai...";
  if (!sb) await sbReady;
  if (!sb) {
    msg.className = "form-msg err";
    msg.textContent = "Internet slow hai, login server se jud nahi paya. Thodi der baad dobara try karein.";
    return;
  }
  const { error } = await sb.auth.signInWithPassword({
    email: String(f.get("email") || "").trim(),
    password: String(f.get("password") || "")
  });
  if (error) {
    const n = +(sessionStorage.getItem("anvi_login_fails") || 0) + 1;
    sessionStorage.setItem("anvi_login_fails", n);
    if (n >= 5) { sessionStorage.setItem("anvi_login_lock", Date.now() + 5 * 60 * 1000); sessionStorage.removeItem("anvi_login_fails"); }
    msg.className = "form-msg err";
    msg.textContent = "Login nahi hua: email/password galat hai ya account band hai.";
    return;
  }
  sessionStorage.removeItem("anvi_login_fails"); sessionStorage.removeItem("anvi_login_lock");
  await refreshSession();
  if (profile && profile.is_active && profile.role !== chosenRole) {
    msg.className = "form-msg err";
    msg.textContent = "Role galat chuna hai. Is account ka asal role " +
      (ROLE_LABEL[profile.role] || profile.role) + " hai — upar wahi role chun kar dobara login karein.";
    await sb.auth.signOut(); session = null; profile = null; show("loginView");
    return;
  }
  if (!profile || !profile.is_active) {
    msg.className = "form-msg err";
    msg.textContent = "Account abhi chalu nahi hai. Admin se role dekar activate karwao.";
    await sb.auth.signOut(); session = null; profile = null; show("loginView");
    return;
  }
  await openDashboard();
}

async function logout() {
  if (sb) await sb.auth.signOut();
  session = null; profile = null;
  show("publicView");
}

/* ---------- Dashboard data ---------- */
async function loadDashData() {
  if (!sb) {
    dashData.appointments = JSON.parse(localStorage.getItem("anvi_demo_appts") || "[]");
    return;
  }
  const role = profile.role;
  const jobs = [
    sb.from("appointments").select("*").order("created_at", { ascending: false }).limit(500),
    sb.from("offers").select("*").order("created_at", { ascending: false })
  ];
  if (["admin", "nurse", "reception"].includes(role))
    jobs.push(sb.from("wards").select("*").order("name")); else jobs.push(Promise.resolve({ data: [] }));
  if (["admin", "pharmacy"].includes(role))
    jobs.push(sb.from("pharmacy").select("*").order("item_name")); else jobs.push(Promise.resolve({ data: [] }));
  if (["admin", "billing", "reception"].includes(role))
    jobs.push(sb.from("bills").select("*").order("bill_date", { ascending: false }).limit(500));
  else jobs.push(Promise.resolve({ data: [] }));
  if (role === "admin")
    jobs.push(sb.from("profiles").select("*").order("created_at"));
  else jobs.push(Promise.resolve({ data: [] }));
  const [a, o, w, p, b, st] = await Promise.all(jobs);
  const errs = [a, o, w, p, b, st].filter((r) => r && r.error);
  dashError = errs.length ? errs[0].error.message : "";
  dashUpdatedAt = new Date();
  dashData = {
    appointments: a.data || [], offers: o.data || [], wards: w.data || [],
    pharmacy: p.data || [], bills: b.data || [], staff: st.data || []
  };
}

function renderSideNav() {
  const sections = ROLE_SECTIONS[profile.role] || ["dashboard"];
  if (!sections.includes(activeSection)) activeSection = "dashboard";
  $("#sideNav").innerHTML = sections.map((s) =>
    `<button type="button" data-section="${s}" class="${s === activeSection ? "active" : ""}">${SECTION_LABEL[s]}</button>`).join("");
}
async function openDashboard() {
  if (!profile || !profile.is_active) { show("loginView"); return; }
  $("#sideName").textContent = (profile && profile.full_name) || "Staff";
  $("#sideRole").textContent = profile ? profile.role : "";
  renderSideNav();
  await loadDashData();
  renderSection();
  show("dashView");
}

function filteredAppts() {
  const now = new Date(); const t = todayStr();
  const q = apptSearch.trim().toLowerCase();
  return dashData.appointments.filter((a) => {
    if (q && ![a.patient_name, a.phone, a.token_no, a.department]
      .some((v) => String(v || "").toLowerCase().includes(q))) return false;
    if (apptFilter.dept !== "all" && a.department !== apptFilter.dept) return false;
    if (apptFilter.range === "today") return a.preferred_date === t;
    if (apptFilter.range === "7days") {
      const d = new Date(a.preferred_date + "T00:00:00");
      return d >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6) &&
        d <= new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    if (apptFilter.range === "month")
      return String(a.preferred_date).slice(0, 7) === t.slice(0, 7);
    return true;
  });
}

function renderSection() {
  document.querySelectorAll("#sideNav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.section === activeSection));
  const el = $("#dashContent");
  const fn = {
    dashboard: viewDashboard, appointments: viewAppointments, doctors: viewDoctors,
    offers: viewOffers, wards: viewWards, pharmacy: viewPharmacy,
    billing: viewBilling, staff: viewStaff, content: viewContent, admin: viewAdmin
  }[activeSection] || viewDashboard;
  el.innerHTML = fn();
  el.querySelectorAll(".bill-form").forEach(refreshBillForm);
  if (activeSection === "dashboard") drawCharts();
}

/* ---------- Dashboard views ---------- */
function kpis() {
  const t = todayStr();
  const todayAppts = dashData.appointments.filter((a) => a.preferred_date === t);
  const bedsTotal = dashData.wards.reduce((s, w) => s + (w.total_beds || 0), 0);
  const bedsFree = dashData.wards.reduce((s, w) => s + Math.max(0, (w.total_beds || 0) - (w.occupied_beds || 0)), 0);
  const revenue = dashData.bills.filter((b) => !billCancelled(b))
    .reduce((s, b) => s + billPayments(b)
      .filter((x) => x.date === t).reduce((a, x) => a + x.amount, 0), 0);
  const pending = dashData.appointments.filter((a) => a.status === "pending").length;
  return { todayAppts: todayAppts.length, bedsFree, bedsTotal, revenue, pending };
}


/* Aaj ki queue: agla patient sabse upar saaf dikhe */
function queueHtml() {
  const t = todayStr();
  const list = dashData.appointments
    .filter((a) => a.preferred_date === t && a.status !== "cancelled")
    .sort((a, b) => String(a.preferred_time || "99:99").localeCompare(String(b.preferred_time || "99:99")));
  const waiting = list.filter((a) => ["pending", "confirmed"].includes(a.status));
  const done = list.filter((a) => a.status === "done").length;
  const next = waiting[0];
  return `<div class="queue-card">
    <h3>🎟️ Aaj ki Queue</h3>
    <div class="queue-stats">
      <span><strong>${waiting.length}</strong> Intezaar me</span>
      <span><strong>${done}</strong> Aaj ho gaye</span>
      <span><strong>${list.length}</strong> Aaj kul</span>
    </div>
    ${next ? `<p class="queue-next">Agla Patient: <strong>${esc(next.patient_name)}</strong>
      · Token ${esc(next.token_no || "-")} · ${esc(next.department)}
      ${next.preferred_time ? "· " + esc(next.preferred_time) : ""}
      · <a href="tel:${esc(next.phone)}">${esc(next.phone)}</a></p>`
      : `<p class="muted">${list.length ? "Queue khaali hai." : "Aaj koi appointment nahi hai."}</p>`}
    ${waiting.length > 1 ? `<ol class="queue-list">${waiting.slice(0, 8).map((a) =>
      `<li><strong>${esc(a.token_no || "-")}</strong> ${esc(a.patient_name)}
       <span class="muted">${esc(a.department)}${a.preferred_time ? " · " + esc(a.preferred_time) : ""}</span>
       <span class="status ${esc(a.status)}">${esc(a.status)}</span></li>`).join("")}</ol>` : ""}
  </div>`;
}

function viewDashboard() {
  const k = kpis();
  const icu = dashData.wards.find((w) => /icu/i.test(w.name + w.ward_type));
  const lowStock = dashData.pharmacy.filter((p) => p.stock_qty <= p.low_stock_at);
  let alerts = "";
  if (dashError) alerts += '<div class="alert-red">Data load me dikkat: ' + esc(dashError) + "</div>";
  const followDue = dashData.appointments.filter((a) =>
    a.followup_date && a.followup_date <= todayStr() && a.status !== "cancelled").length;
  if (followDue) alerts += '<div class="alert-yellow">' + followDue +
    " follow-up aaj ya peeche ke hain — patient ko call karo.</div>";
  const outstanding = dashData.bills.filter((b) => !billCancelled(b))
    .reduce((s, b) => s + billDue(b), 0);
  if (outstanding > 0) alerts += '<div class="alert-yellow">Kul bakaya: ' +
    money(outstanding) + "</div>";
  if (icu && icu.total_beds > 0 && icu.occupied_beds >= icu.total_beds)
    alerts += '<div class="alert-red">ICU beds full hain.</div>';
  if (k.pending > 0)
    alerts += `<div class="alert-yellow">${k.pending} appointment pending hain — confirm karo.</div>`;
  if (lowStock.length)
    alerts += `<div class="alert-yellow">Pharmacy me ${lowStock.length} item kam stock par hain.</div>`;
  return `
    <h2>Admin Report Dashboard</h2>
    <p class="muted">${esc(CFG.HOSPITAL_NAME)}, ${esc(CFG.HOSPITAL_PLACE)} · ${todayStr()}
    ${dashUpdatedAt ? " · " + L("आख़िरी अपडेट", "Last updated") + " " +
      dashUpdatedAt.toLocaleTimeString(LANG === "hi" ? "hi-IN" : "en-IN",
        { hour: "2-digit", minute: "2-digit" }) : ""}
    <button class="btn btn-small" data-refresh type="button">${L("ताज़ा करें", "Refresh")}</button></p>
    ${alerts}
    <div class="kpis">
      <div class="kpi"><div class="num">${k.todayAppts}</div><div class="lbl">Aaj ke Patients / Appointments</div></div>
      <div class="kpi"><div class="num">${k.bedsFree} / ${k.bedsTotal}</div><div class="lbl">Khali Beds (kul)</div></div>
      <div class="kpi"><div class="num">${money(k.revenue)}</div><div class="lbl">Aaj ka Revenue (mila hua)</div></div>
      <div class="kpi"><div class="num">${publicDoctors().length}</div><div class="lbl">Doctors (list me)</div></div>
      <div class="kpi"><div class="num">${k.pending}</div><div class="lbl">Pending Appointments</div></div>
    </div>
    <div class="charts">
      <div class="chart-card"><h3>Pichhle 7 din — Appointments</h3><canvas class="chart" id="chartTrend"></canvas></div>
      <div class="chart-card"><h3>Department ke hisaab se</h3><canvas class="chart" id="chartDept"></canvas></div>
      <div class="chart-card"><h3>Ward-wise Bed Occupancy</h3><canvas class="chart" id="chartBeds"></canvas></div>
    </div>
    ${queueHtml()}
    ${apptTable(dashData.appointments.slice(0, 10), "Haal ki Appointments")}`;
}

function apptTable(list, title) {
  if (!list.length) return `<h3>${esc(title)}</h3><p class="muted">Abhi koi appointment nahi hai.</p>`;
  const canEdit = profile && ["admin", "reception", "doctor", "nurse"].includes(profile.role);
  return `<h3>${esc(title)}</h3><div class="table-wrap"><table>
    <tr><th>Token</th><th>Patient</th><th>Mobile</th><th>Department</th><th>Tareekh</th><th>Status</th>${canEdit ? "<th>Badlo</th>" : ""}</tr>
    ${list.map((a) => `<tr>
      <td>${esc(a.token_no || "-")}</td>
      <td>${esc(a.patient_name)}${a.age ? " (" + esc(a.age) + ")" : ""}<br><span class="muted">${esc(a.problem || "")}</span></td>
      <td><a href="tel:${esc(a.phone)}">${esc(a.phone)}</a></td>
      <td>${esc(a.department)}</td>
      <td>${esc(a.preferred_date)} ${esc(a.preferred_time || "")}</td>
      <td class="status ${esc(a.status)}">${esc(a.status)}</td>
      ${canEdit ? `<td><select data-appt-status="${esc(a.id)}">
        ${["pending", "confirmed", "done", "cancelled"].map((s) =>
          `<option ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}
      </select>
      <button class="btn btn-small" data-edit="appt:${esc(a.id)}" type="button">Edit</button>
      ${profile.role === "admin" ? `<button class="btn btn-danger btn-small" data-appt-del="${esc(a.id)}" type="button">Delete</button>` : ""}
      </td>` : ""}
    </tr>`).join("")}
  </table></div>`;
}

function viewAppointments() {
  const list = filteredAppts();
  return `<h2>Appointments</h2>
    <div class="toolbar">
      <input id="apptSearch" type="search" value="${esc(apptSearch)}"
        placeholder="${L("नाम / मोबाइल / टोकन खोजें", "Search name / mobile / token")}"
        aria-label="${L("अपॉइंटमेंट खोजें", "Search appointments")}">
      <select id="rangeSel" aria-label="Range">
        <option value="today" ${apptFilter.range === "today" ? "selected" : ""}>Today</option>
        <option value="7days" ${apptFilter.range === "7days" ? "selected" : ""}>Last 7 Days</option>
        <option value="month" ${apptFilter.range === "month" ? "selected" : ""}>Monthly</option>
        <option value="all" ${apptFilter.range === "all" ? "selected" : ""}>Sab</option>
      </select>
      <select id="deptSel">
        <option value="all">Sab Department</option>
        ${departments.map((d) => `<option ${apptFilter.dept === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
      </select>
      <button class="btn btn-small" id="csvBtn" type="button">CSV Export</button>
      <button class="btn btn-small" id="printApptBtn" type="button">Print / PDF</button>
    </div>
    ${["admin", "reception"].includes(profile.role) ? `
    <h3>Naya Patient (Walk-in) Jodo</h3>
    <form id="walkinForm" class="inline-form">
      <input name="patient_name" required placeholder="Patient naam">
      <input name="phone" required minlength="10" placeholder="Mobile">
      <select name="department">${departments.map((d) => `<option>${esc(d)}</option>`).join("")}</select>
      <input name="problem" placeholder="Dikkat">
      <button class="btn btn-primary btn-small" type="submit">Token Do</button>
    </form>` : ""}
    ${editing.appt ? apptEditForm() : ""}
    ${apptTable(list, "List (" + list.length + ")")}`;
}


const ROLES = ["admin", "doctor", "reception", "nurse", "pharmacy", "billing"];
const roleOptions = (cur) => ROLES.map((r) =>
  `<option ${r === cur ? "selected" : ""}>${r}</option>`).join("");

function apptEditForm() {
  const a = dashData.appointments.find((x) => x.id === editing.appt);
  if (!a) return "";
  return `<form id="apptEditForm" class="edit-form"><h3>Appointment Edit — ${esc(a.token_no || "")}</h3>
    <input type="hidden" name="id" value="${esc(a.id)}">
    <label>Patient naam<input name="patient_name" required value="${esc(a.patient_name)}"></label>
    <label>Umar<input name="age" type="number" min="0" max="120" value="${a.age == null ? "" : esc(a.age)}"></label>
    <label>Mobile<input name="phone" required minlength="10" value="${esc(a.phone)}"></label>
    <label>Department<select name="department">${departments.map((d) =>
      `<option ${d === a.department ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
    <label>Tareekh<input name="preferred_date" type="date" value="${esc(a.preferred_date)}"></label>
    <label>Samay<input name="preferred_time" value="${esc(a.preferred_time || "")}"></label>
    <label>Dikkat<input name="problem" value="${esc(a.problem || "")}"></label>
    <label>Status<select name="status">${["pending", "confirmed", "done", "cancelled"].map((x) =>
      `<option ${x === a.status ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label>OPD Note<input name="opd_note" value="${esc(a.opd_note || "")}"></label>
    <label>Follow-up tareekh<input name="followup_date" type="date" value="${esc(a.followup_date || "")}"></label>
    <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">Save Karo</button>
    <button class="btn btn-small" data-edit-cancel type="button">Cancel</button></div></form>`;
}

function viewStaff() {
  const pending = JSON.parse(localStorage.getItem("anvi_pending_staff") || "[]");
  return `<h2>Staff — Add / Edit / Delete</h2>
    <div class="alert-yellow"><strong>Zaroori note:</strong> Asal login account Supabase Auth se banta hai
    aur abhi website se naya sign-up <strong>band</strong> hai. Isliye yahan staff jodne par
    sirf pending entry banti hai. Login chalu karne ke liye Admin ko Supabase Dashboard &gt;
    Authentication &gt; Users &gt; Add user me wahi email aur password banana hoga.
    Uske baad staff neeche list me dikhega — yahan se uska role, naam, phone aur
    active/band badal sakte ho.</div>
    <h3>Naya Staff Jodo</h3>
    <form id="staffForm" class="inline-form">
      <input name="full_name" required placeholder="Staff naam">
      <input name="email" type="email" required placeholder="Email (login ke liye)">
      <select name="role">${roleOptions("reception")}</select>
      <input name="phone" placeholder="Mobile">
      <button class="btn btn-primary btn-small" type="submit">Staff Jodo</button>
    </form>
    ${pending.length ? `<h3>Pending Staff (Supabase me user banana baaki)</h3>
    <div class="table-wrap"><table><tr><th>Naam</th><th>Email</th><th>Role</th><th>Mobile</th><th></th></tr>
    ${pending.map((x, i) => `<tr><td>${esc(x.full_name)}</td><td>${esc(x.email)}</td>
      <td>${esc(x.role)}</td><td>${esc(x.phone || "-")}</td>
      <td><button class="btn btn-danger btn-small" data-pending-staff-del="${i}" type="button">Hatao</button></td></tr>`).join("")}
    </table></div>` : ""}
    <div class="alert-yellow"><strong>Password ke baare me:</strong> Staff ka asal password
    koi nahi dekh sakta — Admin bhi nahi. Supabase password ko hash karke rakhta hai,
    isliye password dikhana mumkin nahi hai. Koi staff password bhool jaye to neeche
    <strong>"Password Reset Link Bhejo"</strong> dabayein, uski email par naya password
    banane ka link chala jayega.</div>
    <h3>Chalu Staff List</h3>
    ${editing.staff ? staffEditForm() : ""}
    <div class="table-wrap"><table>
    <tr><th>Naam</th><th>Login ID (Email)</th><th>Role</th><th>Mobile</th><th>Halat</th><th>Action</th></tr>
    ${dashData.staff.length ? dashData.staff.map((x) => `<tr>
      <td>${esc(x.full_name || "-")}</td>
      <td>${esc(x.email || (session && session.user && x.id === session.user.id ? session.user.email : "") || "Email save nahi hai — schema update chalao")}</td>
      <td>${esc(ROLE_LABEL[x.role] || x.role)}</td><td>${esc(x.phone || "-")}</td>
      <td style="font-weight:800;color:${x.is_active ? "var(--green)" : "var(--red)"}">${x.is_active ? "Active" : "Band"}</td>
      <td><button class="btn btn-small" data-edit="staff:${esc(x.id)}" type="button">Edit</button>
      ${(x.email || (session && session.user && x.id === session.user.id)) ? `<button class="btn btn-small" data-staff-reset="${esc(x.email || session.user.email)}" type="button">Password Reset Link Bhejo</button>` : ""}
      <button class="btn btn-small" data-staff-toggle="${esc(x.id)}" type="button">${x.is_active ? "Band Karo" : "Chalu Karo"}</button>
      <button class="btn btn-danger btn-small" data-staff-del="${esc(x.id)}" type="button">Delete</button></td></tr>`).join("")
      : '<tr><td colspan="6" class="muted">Abhi koi staff profile nahi hai.</td></tr>'}
    </table></div>
    <p class="muted">Delete karne par staff ka profile hat jayega aur login band ho jayega.
    Asal Auth user Supabase se alag se hatana hoga.</p>`;
}

function staffEditForm() {
  const x = dashData.staff.find((y) => y.id === editing.staff);
  if (!x) return "";
  return `<form id="staffEditForm" class="edit-form"><h3>Staff Edit</h3>
    <input type="hidden" name="id" value="${esc(x.id)}">
    <label>Naam<input name="full_name" required value="${esc(x.full_name || "")}"></label>
    <label>Login ID (Email)<input name="email" type="email" value="${esc(x.email || "")}" placeholder="staff ki email"></label>
    <label>Role<select name="role">${roleOptions(x.role)}</select></label>
    <label>Mobile<input name="phone" value="${esc(x.phone || "")}"></label>
    <label>Halat<select name="is_active">
      <option value="true" ${x.is_active ? "selected" : ""}>Active (chalu)</option>
      <option value="false" ${!x.is_active ? "selected" : ""}>Band</option></select></label>
    <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">Save Karo</button>
    <button class="btn btn-small" data-edit-cancel type="button">Cancel</button></div></form>`;
}

function logoSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Anvi Hospital logo"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#084a82"/><stop offset=".55" stop-color="#0b5fa5"/><stop offset="1" stop-color="#0e9594"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="15" fill="url(#lg)"/><path d="M17 50 L32 13 L47 50" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="40" r="9" fill="#ffffff"/><path d="M29.5 34.5 h5 v3 h3 v5 h-3 v3 h-5 v-3 h-3 v-5 h3 z" fill="#d92d20"/></svg>`;
}

function printBill(b, mode, duplicate) {
  const items = billItems(b), payments = billPayments(b);
  const sub = billSubtotal(b), disc = num(b.discount), net = billNet(b);
  const paid = billPaid(b), due = billDue(b), status = billStatusLabel(b);
  const no = billNoLabel(b);
  const w = window.open("", "_blank");
  if (!w) { alert(L("प्रिंट विंडो खुल नहीं पाई — ब्राउज़र में पॉपअप अनुमति दें।",
    "The print window could not open — allow popups in the browser.")); return; }
  const patientRows = [
    [L("मरीज का नाम", "Patient Name"), b.patient_name],
    [L("उम्र / लिंग", "Age / Gender"),
      [b.patient_age != null ? b.patient_age : "", genderLabel(b.patient_gender)].filter(Boolean).join(" / ")],
    [L("मोबाइल नंबर", "Mobile Number"), b.patient_phone],
    [L("डॉक्टर का नाम", "Doctor Name"), b.doctor_name],
    ["OPD/IPD " + L("नंबर", "Number"), b.opd_ipd_no]
  ].filter((r) => r[1]);
  const cancelInfo = billCancelled(b)
    ? `<p class="cancel">${L("यह बिल रद्द है", "This bill is cancelled")}` +
      (b.cancel_reason ? " — " + esc(b.cancel_reason) : "") +
      (num(b.refund_amount) > 0 ? `<br>${L("वापस किया गया", "Refunded")}: ${billMoney(b.refund_amount)}` : "") + "</p>"
    : "";
  const payRows = payments.length ? payments.map((x) =>
    `<tr><td>${esc(x.date)}</td><td>${esc(payMethodLabel(x.method))}</td><td class="right">${billMoney(x.amount)}</td></tr>`).join("")
    : `<tr><td colspan="3">${L("अभी कोई भुगतान नहीं मिला", "No payment received yet")}</td></tr>`;
  const head = `<div class="head"><div>${logoSvg(mode === "thermal" ? 46 : 72)}</div>
    <h1>${esc(CFG.HOSPITAL_NAME)}</h1>
    <p>${esc(CFG.HOSPITAL_PLACE)} · ${esc(CFG.DOCTOR_NAME)} (${esc(CFG.DOCTOR_DEPT)})</p>
    <p>${L("संपर्क", "Contact")}: ${esc(CFG.PHONE_1)} / ${esc(CFG.PHONE_2)} · Instagram: @${esc(CFG.INSTAGRAM)}</p>
    <p>${L("रास्ता", "Directions")}: maps.app.goo.gl/nkhMRA9SGQqfYhkSA</p></div>
    <div class="title">${L("अस्पताल बिल / रसीद", "HOSPITAL BILL / RECEIPT")}${duplicate ? " — " + L("दूसरी प्रति", "DUPLICATE COPY") : ""}</div>
    <div class="meta"><span><strong>${L("बिल नंबर", "Bill No")}:</strong> ${esc(no)}</span>
    <span><strong>${L("तारीख़ और समय", "Date & Time")}:</strong> ${billDateTime(b)}</span>
    <span class="badge">${esc(status)}</span></div>
    <table class="patient">${patientRows.map((r) =>
      `<tr><td class="lbl">${esc(r[0])}</td><td><strong>${esc(r[1])}</strong></td></tr>`).join("")}</table>
    ${cancelInfo}`;
  const itemsTable = `<table><tr><th>${L("सेवा / विवरण", "Service / Description")}</th>
    <th class="right">${L("मात्रा", "Qty")}</th><th class="right">${L("दर", "Rate")}</th>
    <th class="right">${L("रकम", "Amount")}</th></tr>
    ${items.map((i) => `<tr><td>${esc(i.name)}</td><td class="right">${i.qty}</td>
      <td class="right">${billMoney(i.rate)}</td><td class="right">${billMoney(i.qty * i.rate)}</td></tr>`).join("")}
    <tr><td colspan="3" class="right">${L("कुल", "Subtotal")}</td><td class="right">${billMoney(sub)}</td></tr>
    ${disc > 0 ? `<tr><td colspan="3" class="right">${L("छूट", "Discount")}</td><td class="right">− ${billMoney(disc)}</td></tr>` : ""}
    <tr class="total"><td colspan="3" class="right">${L("देय कुल रकम", "Net Payable")}</td><td class="right">${billMoney(net)}</td></tr>
    <tr><td colspan="3" class="right">${L("प्राप्त भुगतान", "Received")}</td><td class="right">${billMoney(paid)}</td></tr>
    <tr class="total due"><td colspan="3" class="right">${L("शेष बकाया", "Balance Due")}</td><td class="right">${billMoney(due)}</td></tr></table>
    <h3>${L("भुगतान का विवरण", "Payment History")}</h3>
    <table><tr><th>${L("तारीख़", "Date")}</th><th>${L("माध्यम", "Method")}</th>
    <th class="right">${L("रकम", "Amount")}</th></tr>${payRows}</table>
    ${b.notes ? `<p><strong>${L("नोट", "Notes")}:</strong> ${esc(b.notes)}</p>` : ""}`;
  const foot = `<div class="sign"><div class="line">${L("मरीज / परिजन के हस्ताक्षर", "Patient / Family Signature")}</div>
    <div class="line">${L("अधिकृत कर्मचारी के हस्ताक्षर", "Authorised Staff Signature")}</div></div>
    <p class="foot">${L("धन्यवाद। आपकी सेहत, हमारी ज़िम्मेदारी।", "Thank you. Your health, our responsibility.")}
    — ${esc(CFG.HOSPITAL_NAME)}, ${esc(CFG.HOSPITAL_PLACE)}</p>`;
  const css = mode === "thermal"
    ? `@page{size:80mm auto;margin:4mm}*{box-sizing:border-box}
       body{font-family:system-ui,sans-serif;color:#000;margin:0;font-size:12px;width:72mm}
       .head{text-align:center;border-bottom:1px dashed #000;padding-bottom:6px}
       .head h1{font-size:16px;margin:2px 0}.head p{margin:1px 0;font-size:11px}
       .title{text-align:center;font-weight:800;margin:8px 0}
       .meta{display:grid;gap:2px;margin-bottom:8px}.badge{font-weight:800}
       table{width:100%;border-collapse:collapse;margin:6px 0}
       th,td{border-bottom:1px dashed #999;padding:4px 2px;text-align:left;vertical-align:top}
       .right{text-align:right}.total td{font-weight:800}.lbl{width:38%;color:#333}
       .cancel{border:1px solid #000;padding:6px;font-weight:700}
       .sign{display:grid;gap:26px;margin-top:34px}.line{border-top:1px solid #000;padding-top:4px}
       .foot{text-align:center;margin-top:14px;font-size:11px}h3{margin:10px 0 2px;font-size:12px}`
    : `@page{size:A4;margin:14mm}*{box-sizing:border-box}
       body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#17242e;margin:0}
       .bill{max-width:760px;margin:0 auto;border:2px solid #0b5fa5;border-radius:12px;padding:26px}
       .head{text-align:center;border-bottom:3px double #0b5fa5;padding-bottom:14px}
       .head h1{margin:0;color:#084a82;font-size:28px}.head p{margin:3px 0;color:#43586a}
       .title{text-align:center;font-weight:800;letter-spacing:2px;margin:14px 0;color:#0b5fa5}
       .meta{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px}
       .badge{font-weight:800;border:2px solid #0b5fa5;border-radius:999px;padding:2px 12px;color:#084a82}
       table{width:100%;border-collapse:collapse;margin:10px 0}
       th,td{border:1px solid #b9cfdf;padding:9px;text-align:left}
       th{background:#eef4fa}.right{text-align:right}.lbl{width:30%;background:#eef4fa;font-weight:700}
       .total td{font-weight:800;background:#eef4fa}.due td{color:#b42318}
       .cancel{background:#fdecea;border:1px solid #f5c6c0;color:#7a1a12;border-radius:8px;padding:10px;font-weight:700}
       .sign{display:flex;justify-content:space-between;gap:30px;margin-top:56px}
       .line{border-top:1px solid #17242e;padding-top:6px;min-width:200px;text-align:center}
       .foot{text-align:center;color:#5b6b78;margin-top:22px;font-size:13px}
       @media print{body{margin:0}.bill{border-width:1.5px}}`;
  w.document.write(`<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8">
    <title>${L("बिल", "Bill")} ${esc(no)} — ${esc(CFG.HOSPITAL_NAME)}</title><style>${css}</style></head>
    <body><div class="bill">${head}${itemsTable}${foot}</div></body></html>`);
  w.document.close();
  /* Inline script ki jagah yahin se print — CSP ke saath bhi chalega */
  w.focus();
  setTimeout(() => { try { w.print(); } catch (e) {} }, 300);
}


function doctorEditForm() {
  const d = doctors.find((x) => x.id === editing.doctor);
  if (!d) return "";
  return `<form id="doctorEditForm" class="edit-form"><h3>Doctor Edit</h3>
    <input type="hidden" name="id" value="${esc(d.id)}">
    <label>Naam<input name="name" required value="${esc(d.name)}"></label>
    <label>Department<input name="department" required value="${esc(d.department)}"></label>
    <label>Qualification<input name="qualification" value="${esc(d.qualification || "")}"></label>
    <label>Timing<input name="timing" value="${esc(d.timing || "")}"></label>
    <label>Fees<input name="fees" type="number" min="0" value="${d.fees == null ? "" : esc(d.fees)}"></label>
    <label>Halat<select name="is_active">
      <option value="true" ${d.is_active !== false ? "selected" : ""}>Chalu (website par dikhe)</option>
      <option value="false" ${d.is_active === false ? "selected" : ""}>Band (na dikhe)</option></select></label>
    <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">Save Karo</button>
    <button class="btn btn-small" data-edit-cancel type="button">Cancel</button></div></form>`;
}

function viewDoctors() {
  const isAdmin = profile.role === "admin";
  return `<h2>Doctors</h2>
  ${editing.doctor ? doctorEditForm() : ""}
  <div class="table-wrap"><table>
    <tr><th>Naam</th><th>Department</th><th>Timing</th><th>Fees</th>${isAdmin ? "<th>Action</th>" : ""}</tr>
    ${doctors.map((d) => `<tr><td>${esc(d.name)} ${d.is_demo ? '<span class="chip demo">DEMO</span>' : ""} ${d.is_active === false ? '<span class="chip demo">Band</span>' : ""}</td>
      <td>${esc(d.department)}</td><td>${esc(d.timing || "-")}</td>
      <td>${d.fees != null ? money(d.fees) : "-"}</td>
      ${isAdmin ? `<td><button class="btn btn-small" data-edit="doctor:${esc(d.id)}" type="button">Edit</button>
      <button class="btn btn-danger btn-small" data-doctor-del="${esc(d.id)}" type="button">Delete</button></td>` : ""}
      </tr>`).join("")}
  </table></div>
  <p class="muted">Naya doctor Admin page se jodte hain.</p>`;
}

function viewOffers() {
  const isAdmin = profile.role === "admin";
  return `<h2>Offers — Sirf Staff Ke Liye</h2>
    <p class="muted">Ye offers public website par nahi dikhte.</p>
    ${isAdmin ? `<form id="offerForm" class="inline-form">
      <input name="title" required placeholder="Offer ka naam">
      <input name="discount_text" placeholder="Discount, jaise 20% off">
      <input name="description" placeholder="Detail">
      <button class="btn btn-primary btn-small" type="submit">Offer Jodo</button>
    </form>` : ""}
    <div class="grid cards">
    ${dashData.offers.length ? dashData.offers.map((o) => `
      <article class="card">
        ${o.is_demo ? '<span class="chip demo">DEMO</span>' : ""}
        <span class="chip">${o.is_active ? "Chalu" : "Band"}</span>
        <h3>${esc(o.title)}</h3>
        <p>${esc(o.discount_text || "")}</p>
        <p class="muted">${esc(o.description || "")}</p>
        ${isAdmin ? `<button class="btn btn-small" data-offer-toggle="${esc(o.id)}" type="button">${o.is_active ? "Band Karo" : "Chalu Karo"}</button>
        <button class="btn btn-danger btn-small" data-offer-del="${esc(o.id)}" type="button">Delete</button>` : ""}
      </article>`).join("") : '<p class="muted">Abhi koi offer nahi hai.</p>'}
    </div>`;
}

function viewWards() {
  const canEdit = ["admin", "nurse"].includes(profile.role);
  const total = dashData.wards.reduce((sum, w) => sum + (w.total_beds || 0), 0);
  const occ = dashData.wards.reduce((sum, w) => sum + (w.occupied_beds || 0), 0);
  const edit = dashData.wards.find((w) => w.id === editing.ward);
  return `<h2>Wards &amp; Beds</h2>
  <div class="kpis">
    <div class="kpi"><div class="num">${total}</div><div class="lbl">Kul Beds</div></div>
    <div class="kpi"><div class="num">${occ}</div><div class="lbl">Bhare Beds</div></div>
    <div class="kpi"><div class="num">${Math.max(0, total - occ)}</div><div class="lbl">Khali Beds</div></div>
  </div>
  ${canEdit ? `<h3>Naya Ward Jodo</h3>
  <form id="wardForm" class="inline-form">
    <input name="name" required placeholder="Ward naam">
    <input name="ward_type" placeholder="Type, jaise ICU / General">
    <input name="total_beds" type="number" min="0" required placeholder="Kul beds">
    <input name="occupied_beds" type="number" min="0" value="0" placeholder="Bhare beds">
    <button class="btn btn-primary btn-small" type="submit">Ward Jodo</button>
  </form>` : ""}
  ${edit && canEdit ? `<form id="wardEditForm" class="edit-form"><h3>Ward Edit — ${esc(edit.name)}</h3>
    <input type="hidden" name="id" value="${esc(edit.id)}">
    <label>Ward naam<input name="name" required value="${esc(edit.name)}"></label>
    <label>Type<input name="ward_type" value="${esc(edit.ward_type || "")}"></label>
    <label>Kul beds<input name="total_beds" type="number" min="0" required value="${esc(edit.total_beds)}"></label>
    <label>Bhare beds<input name="occupied_beds" type="number" min="0" required value="${esc(edit.occupied_beds)}"></label>
    <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">Save Karo</button>
    <button class="btn btn-small" data-edit-cancel type="button">Cancel</button></div></form>` : ""}
  <div class="table-wrap"><table>
    <tr><th>Ward</th><th>Type</th><th>Kul Beds</th><th>Bhare</th><th>Khali</th>${canEdit ? "<th>Action</th>" : ""}</tr>
    ${dashData.wards.length ? dashData.wards.map((w) => {
      const free = Math.max(0, w.total_beds - w.occupied_beds);
      const color = free === 0 ? "var(--red)" : free <= 2 ? "var(--yellow)" : "var(--green)";
      return `<tr><td>${esc(w.name)}</td><td>${esc(w.ward_type || "-")}</td>
        <td>${w.total_beds}</td><td>${w.occupied_beds}</td>
        <td style="color:${color};font-weight:800">${free}</td>
        ${canEdit ? `<td><input type="number" min="0" max="${w.total_beds}" value="${w.occupied_beds}"
          data-ward-occ="${esc(w.id)}" title="Bhare beds badlo"
          style="width:72px;padding:7px;border:1px solid var(--line);border-radius:8px">
          <button class="btn btn-small" data-edit="ward:${esc(w.id)}" type="button">Edit</button>
          <button class="btn btn-danger btn-small" data-ward-del="${esc(w.id)}" type="button">Delete</button></td>` : ""}
      </tr>`;
    }).join("") : '<tr><td colspan="6" class="muted">Abhi koi ward nahi hai.</td></tr>'}
  </table></div>`;
}

function viewPharmacy() {
  const canEdit = ["admin", "pharmacy"].includes(profile.role);
  return `<h2>Pharmacy Stock</h2>
    ${canEdit ? `<form id="pharmaForm" class="inline-form">
      <input name="item_name" required placeholder="Dawa / item naam">
      <input name="stock_qty" type="number" min="0" value="0" placeholder="Stock">
      <input name="unit" placeholder="Unit, jaise strip / bottle" style="max-width:170px">
      <input name="low_stock_at" type="number" min="0" value="5" placeholder="Kam stock seema" title="Kam stock seema">
      <button class="btn btn-primary btn-small" type="submit">Item Jodo</button>
    </form>` : ""}
    <div class="table-wrap"><table>
    <tr><th>Item</th><th>Stock</th><th>Halat</th>${canEdit ? "<th>Action</th>" : ""}</tr>
    ${dashData.pharmacy.length ? dashData.pharmacy.map((p) => `<tr>
      <td>${esc(p.item_name)}</td><td>${p.stock_qty} ${esc(p.unit || "")}</td>
      <td style="font-weight:800;color:${p.stock_qty <= p.low_stock_at ? "var(--red)" : "var(--green)"}">
        ${p.stock_qty <= p.low_stock_at ? "Kam stock" : "Theek hai"}</td>
      ${canEdit ? `<td><input type="number" min="0" value="${esc(p.stock_qty)}"
        data-pharma-stock="${esc(p.id)}" title="Stock badlo"
        style="width:80px;padding:7px;border:1px solid var(--line);border-radius:8px">
        <button class="btn btn-danger btn-small" data-pharma-del="${esc(p.id)}" type="button">Delete</button></td>` : ""}
      </tr>`).join("")
      : '<tr><td colspan="4" class="muted">Abhi koi item nahi hai.</td></tr>'}
    </table></div>`;
}

function itemRow(i) {
  i = i || { name: "", qty: 1, rate: "" };
  return `<div class="item-row">
    <input name="item_name" required placeholder="${L("सेवा का नाम, जैसे डॉक्टर फ़ीस / दवा / जाँच / बेड चार्ज", "Service name, e.g. Doctor fee / Medicine / Test / Bed charge")}" value="${esc(i.name)}">
    <input name="item_qty" type="number" min="1" step="1" required value="${esc(i.qty)}" title="${L("मात्रा", "Qty")}">
    <input name="item_rate" type="number" min="0" step="0.01" required placeholder="${L("दर ₹", "Rate ₹")}" value="${i.rate === "" ? "" : esc(i.rate)}">
    <span class="item-amt">${billMoney(num(i.qty) * num(i.rate))}</span>
    <button class="btn btn-danger btn-small" data-item-remove type="button" title="${L("हटाएँ", "Remove")}">×</button>
  </div>`;
}
function billFormFields(b, isNew) {
  const items = b ? billItems(b) : [{ name: "", qty: 1, rate: "" }];
  const doctorOpts = publicDoctors().map((d) => d.name);
  if (b && b.doctor_name && !doctorOpts.includes(b.doctor_name)) doctorOpts.push(b.doctor_name);
  return `
  <div class="bill-grid">
    <label>${L("मरीज का पूरा नाम", "Patient Full Name")} *<input name="patient_name" required value="${esc(b ? b.patient_name : "")}"></label>
    <label>${L("उम्र", "Age")}<input name="patient_age" type="number" min="0" max="120" value="${b && b.patient_age != null ? esc(b.patient_age) : ""}"></label>
    <label>${L("लिंग", "Gender")}<select name="patient_gender">
      <option value="">—</option>
      ${["Male", "Female", "Other"].map((g) =>
        `<option value="${g}" ${b && b.patient_gender === g ? "selected" : ""}>${genderLabel(g)}</option>`).join("")}
    </select></label>
    <label>${L("मोबाइल नंबर", "Mobile Number")}<input name="patient_phone" inputmode="tel" value="${esc(b ? b.patient_phone || "" : "")}"></label>
    <label>${L("डॉक्टर का नाम", "Doctor Name")}<select name="doctor_name">
      <option value="">—</option>
      ${doctorOpts.map((n) => `<option ${b && b.doctor_name === n ? "selected" : ""}>${esc(n)}</option>`).join("")}
    </select></label>
    <label>OPD/IPD ${L("नंबर", "Number")}<input name="opd_ipd_no" value="${esc(b ? b.opd_ipd_no || "" : "")}" placeholder="OPD-101"></label>
    <label>${L("बिल तारीख़", "Bill Date")}<input name="bill_date" type="date" required value="${esc(b ? b.bill_date : todayStr())}"></label>
    <label>${L("छूट ₹", "Discount ₹")}<input name="discount" type="number" min="0" step="0.01" value="${b ? esc(num(b.discount)) : 0}"></label>
  </div>
  <h4>${L("सेवाएँ (एक-एक करके जोड़ें)", "Services (add one by one)")}</h4>
  <div class="item-head"><span>${L("सेवा", "Service")}</span><span>${L("मात्रा", "Qty")}</span><span>${L("दर", "Rate")}</span><span>${L("रकम", "Amount")}</span><span></span></div>
  <div class="item-rows">${items.map(itemRow).join("")}</div>
  <button class="btn btn-small" data-item-add type="button">+ ${L("सेवा जोड़ें", "Add Service")}</button>
  <div class="bill-totals"></div>
  ${isNew ? `<div class="bill-grid">
    <label>${L("अभी मिला भुगतान ₹", "Payment Received Now ₹")}<input name="pay_amount" type="number" min="0" step="0.01" value="0"></label>
    <label>${L("भुगतान का माध्यम", "Payment Method")}<select name="pay_method">
      ${PAY_METHODS.map((m) => `<option value="${m}">${payMethodLabel(m)}</option>`).join("")}
    </select></label>
  </div>` : ""}
  <label>${L("नोट", "Notes")}<input name="notes" value="${esc(b ? b.notes || "" : "")}" placeholder="${L("जैसे OPD / दवा", "e.g. OPD / Medicine")}"></label>`;
}
function billTotalsHtml(form) {
  const names = [...form.querySelectorAll("[name=item_name]")];
  const sub = names.reduce((s, _n, i) => s +
    num(form.querySelectorAll("[name=item_qty]")[i].value) *
    num(form.querySelectorAll("[name=item_rate]")[i].value), 0);
  const disc = num(form.querySelector("[name=discount]").value);
  const net = Math.max(0, sub - disc);
  return `<span>${L("कुल", "Subtotal")}: <strong>${billMoney(sub)}</strong></span>
    <span>${L("छूट", "Discount")}: <strong>${billMoney(disc)}</strong></span>
    <span>${L("देय कुल", "Net Payable")}: <strong>${billMoney(net)}</strong></span>`;
}
function refreshBillForm(form) {
  form.querySelectorAll(".item-row").forEach((row) => {
    row.querySelector(".item-amt").textContent =
      billMoney(num(row.querySelector("[name=item_qty]").value) *
                num(row.querySelector("[name=item_rate]").value));
  });
  const t = form.querySelector(".bill-totals");
  if (t) t.innerHTML = billTotalsHtml(form);
}
function collectBill(form, existing) {
  const names = [...form.querySelectorAll("[name=item_name]")];
  const items = names.map((_n, i) => ({
    name: names[i].value.trim(),
    qty: Math.max(1, num(form.querySelectorAll("[name=item_qty]")[i].value) || 1),
    rate: num(form.querySelectorAll("[name=item_rate]")[i].value)
  })).filter((i) => i.name);
  const f = new FormData(form);
  const discount = num(f.get("discount"));
  const subtotal = items.reduce((s, i) => s + i.qty * i.rate, 0);
  const amount = Math.max(0, subtotal - discount);
  let payments = existing ? billPayments(existing) : [];
  if (!existing && num(f.get("pay_amount")) > 0)
    payments = [{ date: String(f.get("bill_date") || todayStr()),
      amount: num(f.get("pay_amount")), method: String(f.get("pay_method") || "Cash"),
      by: profile ? profile.full_name : "" }];
  const paid = payments.reduce((s, x) => s + x.amount, 0);
  const payload = {
    patient_name: String(f.get("patient_name") || "").trim(),
    patient_age: f.get("patient_age") ? Number(f.get("patient_age")) : null,
    patient_gender: String(f.get("patient_gender") || ""),
    patient_phone: String(f.get("patient_phone") || "").trim(),
    doctor_name: String(f.get("doctor_name") || ""),
    opd_ipd_no: String(f.get("opd_ipd_no") || "").trim(),
    bill_date: String(f.get("bill_date") || todayStr()),
    items, discount, amount, payments, paid_amount: paid,
    notes: String(f.get("notes") || "").trim(),
    status: existing && billCancelled(existing) ? "cancelled"
      : amount - paid <= 0.005 ? "paid" : paid > 0 ? "partial" : "pending"
  };
  return { payload, items, discount, subtotal, amount, paid };
}
async function saveBill(payload, id) {
  let res = id
    ? await sb.from("bills").update(payload).eq("id", id)
    : await sb.from("bills").insert({ ...payload, created_by: session.user.id });
  if (res.error && /column|schema cache/i.test(res.error.message || "")) {
    const legacy = { patient_name: payload.patient_name, amount: payload.amount,
      paid_amount: payload.paid_amount, status: payload.status === "cancelled" ? "pending" : payload.status,
      bill_date: payload.bill_date, notes: payload.notes };
    res = id ? await sb.from("bills").update(legacy).eq("id", id)
             : await sb.from("bills").insert({ ...legacy, created_by: session.user.id });
    if (!res.error) alert(L(
      "बिल सेव हो गया, लेकिन नए कॉलम अभी डेटाबेस में नहीं हैं। Supabase SQL Editor में अपडेट वाला SQL चलाएँ, तभी आइटम/भुगतान इतिहास सेव होगा।",
      "The bill was saved, but the new columns are not in the database yet. Run the update SQL in the Supabase SQL Editor so items/payment history are saved."));
  }
  return res;
}
function dailyReport() {
  const d = billReportDate;
  const dayBills = dashData.bills.filter((b) => b.bill_date === d && !billCancelled(b));
  const billing = dayBills.reduce((s, b) => s + billNet(b), 0);
  const collection = dashData.bills.filter((b) => !billCancelled(b))
    .reduce((s, b) => s + billPayments(b).filter((x) => x.date === d)
      .reduce((a, x) => a + x.amount, 0), 0);
  const outstanding = dashData.bills.filter((b) => !billCancelled(b))
    .reduce((s, b) => s + billDue(b), 0);
  const cancelled = dashData.bills.filter((b) => b.bill_date === d && billCancelled(b)).length;
  return `<div class="toolbar"><strong>${L("रोज़ का हिसाब", "Daily Collection Report")}</strong>
    <input type="date" id="billReportDate" value="${esc(d)}"></div>
    <div class="kpis">
      <div class="kpi"><div class="num">${billMoney(billing)}</div><div class="lbl">${L("उस दिन की बिलिंग", "Billing That Day")} (${dayBills.length} ${L("बिल", "bills")})</div></div>
      <div class="kpi"><div class="num">${billMoney(collection)}</div><div class="lbl">${L("उस दिन की वसूली", "Collection That Day")}</div></div>
      <div class="kpi"><div class="num">${billMoney(outstanding)}</div><div class="lbl">${L("कुल बकाया", "Total Outstanding")}</div></div>
      <div class="kpi"><div class="num">${cancelled}</div><div class="lbl">${L("रद्द बिल", "Cancelled Bills")}</div></div>
    </div>`;
}
function viewBilling() {
  const canEdit = ["admin", "billing"].includes(profile.role);
  const edit = dashData.bills.find((b) => b.id === editing.bill);
  const payBill = dashData.bills.find((b) => b.id === editing.payment);
  return `<div data-no-i18n><h2>${L("बिलिंग", "Billing")}</h2>
    ${dailyReport()}
    ${canEdit ? `<h3>${L("नया बिल बनाएँ", "Create New Bill")}</h3>
    <form id="billForm" class="edit-form bill-form">${billFormFields(null, true)}
      <div class="row-btns"><button class="btn btn-primary" type="submit">${L("बिल बनाएँ", "Create Bill")}</button></div>
    </form>` : ""}
    ${edit && canEdit ? `<form id="billEditForm" class="edit-form bill-form">
      <h3>${L("बिल बदलें", "Edit Bill")} — ${esc(billNoLabel(edit))}</h3>
      <input type="hidden" name="id" value="${esc(edit.id)}">
      ${billFormFields(edit, false)}
      <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">${L("सेव करें", "Save")}</button>
      <button class="btn btn-small" data-edit-cancel type="button">${L("रद्द करें", "Cancel")}</button></div></form>` : ""}
    ${payBill && canEdit ? `<form id="paymentForm" class="edit-form">
      <h3>${L("भुगतान जोड़ें", "Add Payment")} — ${esc(billNoLabel(payBill))} · ${esc(payBill.patient_name)}</h3>
      <input type="hidden" name="id" value="${esc(payBill.id)}">
      <p class="muted">${L("शेष बकाया", "Balance Due")}: <strong>${billMoney(billDue(payBill))}</strong></p>
      <div class="bill-grid">
        <label>${L("रकम ₹", "Amount ₹")}<input name="pay_amount" type="number" min="0.01" step="0.01" required value="${esc(billDue(payBill))}"></label>
        <label>${L("तारीख़", "Date")}<input name="pay_date" type="date" required value="${todayStr()}"></label>
        <label>${L("माध्यम", "Method")}<select name="pay_method">
          ${PAY_METHODS.map((m) => `<option value="${m}">${payMethodLabel(m)}</option>`).join("")}
        </select></label>
      </div>
      ${billPayments(payBill).length ? `<table><tr><th>${L("तारीख़", "Date")}</th><th>${L("माध्यम", "Method")}</th><th>${L("रकम", "Amount")}</th></tr>
        ${billPayments(payBill).map((x) => `<tr><td>${esc(x.date)}</td><td>${esc(payMethodLabel(x.method))}</td><td>${billMoney(x.amount)}</td></tr>`).join("")}</table>` : ""}
      <div class="row-btns"><button class="btn btn-primary btn-small" type="submit">${L("भुगतान सेव करें", "Save Payment")}</button>
      <button class="btn btn-small" data-edit-cancel type="button">${L("रद्द करें", "Cancel")}</button></div></form>` : ""}
    <div class="toolbar"><input id="billSearch" type="search" value="${esc(billSearch)}"
      placeholder="${L("बिल नंबर / मरीज / मोबाइल खोजें", "Search bill no / patient / mobile")}"
      aria-label="${L("बिल खोजें", "Search bills")}"></div>
    <div class="table-wrap"><table>
    <tr><th>${L("बिल नंबर", "Bill No")}</th><th>${L("तारीख़ और समय", "Date & Time")}</th>
    <th>${L("मरीज", "Patient")}</th><th>${L("कुल बिल", "Bill Total")}</th>
    <th>${L("मिला", "Received")}</th><th>${L("बाकी", "Balance")}</th>
    <th>${L("स्थिति", "Status")}</th><th>${L("कार्रवाई", "Action")}</th></tr>
    ${dashData.bills.length ? dashData.bills.filter((b) => {
      const q = billSearch.trim().toLowerCase();
      return !q || [billNoLabel(b), b.patient_name, b.patient_phone, b.doctor_name]
        .some((v) => String(v || "").toLowerCase().includes(q));
    }).map((b) => `<tr class="${billCancelled(b) ? "bill-cancelled" : ""}">
      <td><strong>${esc(billNoLabel(b))}</strong></td>
      <td>${billDateTime(b)}</td>
      <td>${esc(b.patient_name)}${b.patient_phone ? `<br><span class="muted">${esc(b.patient_phone)}</span>` : ""}
        ${b.doctor_name ? `<br><span class="muted">${esc(b.doctor_name)}</span>` : ""}
        ${billCancelled(b) && b.cancel_reason ? `<br><span class="muted">${L("रद्द का कारण", "Cancel reason")}: ${esc(b.cancel_reason)}</span>` : ""}</td>
      <td>${billMoney(billNet(b))}</td><td>${billMoney(billPaid(b))}</td>
      <td>${billMoney(billDue(b))}</td>
      <td class="status ${billStatusKey(b)}">${esc(billStatusLabel(b))}</td>
      <td>
      <button class="btn btn-primary btn-small" data-bill-print="${esc(b.id)}" type="button">A4 ${L("प्रिंट", "Print")}</button>
      <button class="btn btn-small" data-bill-thermal="${esc(b.id)}" type="button">80mm</button>
      <button class="btn btn-small" data-bill-dup="${esc(b.id)}" type="button">${L("दूसरी प्रति", "Duplicate")}</button>
      ${canEdit && !billCancelled(b) ? `<button class="btn btn-small" data-bill-pay="${esc(b.id)}" type="button">${L("भुगतान जोड़ें", "Add Payment")}</button>
      <button class="btn btn-small" data-edit="bill:${esc(b.id)}" type="button">${L("बदलें", "Edit")}</button>
      <button class="btn btn-danger btn-small" data-bill-cancel="${esc(b.id)}" type="button">${L("बिल रद्द करें", "Cancel Bill")}</button>` : ""}
      ${canEdit && billCancelled(b) ? `<button class="btn btn-small" data-bill-restore="${esc(b.id)}" type="button">${L("वापस चालू करें", "Restore")}</button>` : ""}
      ${canEdit ? `<button class="btn btn-danger btn-small" data-bill-del="${esc(b.id)}" type="button">${L("हटाएँ", "Delete")}</button>` : ""}
      </td></tr>`).join("")
      : `<tr><td colspan="8" class="muted">${L("अभी कोई बिल नहीं है।", "There are no bills yet.")}</td></tr>`}
    </table></div></div>`;
}


function viewAdmin() {
  return `<h2>Admin — Sab Kuch Badlo</h2>
    <p class="muted">Yahan se doctors jodo/edit/delete karo. Staff ke liye alag
    <strong>Staff</strong> page hai. Hospital naam, number aur Instagram
    <code>config.js</code> se badalte hain.</p>
    ${editing.doctor ? doctorEditForm() : ""}
    <h3>Naya Doctor Jodo</h3>
    <form id="doctorForm" class="inline-form">
      <input name="name" required placeholder="Doctor naam">
      <input name="department" required placeholder="Department">
      <input name="timing" placeholder="Timing, jaise 10AM-2PM">
      <input name="fees" type="number" min="0" placeholder="Fees">
      <button class="btn btn-primary btn-small" type="submit">Doctor Jodo</button>
    </form>
    <div class="table-wrap"><table>
      <tr><th>Naam</th><th>Department</th><th>Timing</th><th>Fees</th><th></th></tr>
      ${doctors.map((d) => `<tr><td>${esc(d.name)} ${d.is_demo ? '<span class="chip demo">DEMO</span>' : ""}</td>
        <td>${esc(d.department)}</td><td>${esc(d.timing || "-")}</td>
        <td>${d.fees != null ? money(d.fees) : "-"}</td>
        <td><button class="btn btn-small" data-edit="doctor:${esc(d.id)}" type="button">Edit</button> <button class="btn btn-danger btn-small" data-doctor-del="${esc(d.id)}" type="button">Delete</button></td></tr>`).join("")}
    </table></div>
    <p class="muted">Offers Admin ke Offers page se bante hain. Wards/Pharmacy/Billing
    unke apne page se badalte hain.</p>`;
}

/* ---------- Charts (canvas, bina library) ---------- */
function drawBar(canvas, labels, values, color) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width = canvas.offsetWidth * 2, H = canvas.height = 400;
  ctx.clearRect(0, 0, W, H);
  const max = Math.max(1, ...values);
  const bw = W / Math.max(1, values.length);
  ctx.font = "24px system-ui"; ctx.textAlign = "center";
  values.forEach((v, i) => {
    const h = (H - 70) * (v / max);
    ctx.fillStyle = color;
    ctx.fillRect(i * bw + bw * 0.2, H - 40 - h, bw * 0.6, h);
    ctx.fillStyle = "#17242e";
    ctx.fillText(String(v), i * bw + bw / 2, H - 50 - h);
    ctx.fillStyle = "#5b6b78";
    ctx.fillText(translateText(String(labels[i])).slice(0, 10), i * bw + bw / 2, H - 12);
  });
}
function drawCharts() {
  const days = [], counts = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const s = localDateStr(d);
    days.push(s.slice(5));
    counts.push(dashData.appointments.filter((a) => a.preferred_date === s).length);
  }
  drawBar($("#chartTrend"), days, counts, "#0b5fa5");
  const byDept = {};
  dashData.appointments.forEach((a) => { byDept[a.department] = (byDept[a.department] || 0) + 1; });
  const dl = Object.keys(byDept);
  drawBar($("#chartDept"), dl.length ? dl : ["—"], dl.length ? dl.map((d) => byDept[d]) : [0], "#0e9594");
  drawBar($("#chartBeds"),
    dashData.wards.map((w) => w.name),
    dashData.wards.map((w) => w.occupied_beds), "#b54708");
}

/* ---------- Actions ---------- */
async function logActivity(action, detail) {
  if (!sb || !session) return;
  await sb.from("activity_log").insert({
    actor_id: session.user.id,
    actor_name: profile ? profile.full_name : "",
    actor_role: profile ? profile.role : "",
    action, detail: detail || ""
  });
}
async function reloadDash() { await loadPublic(); await loadDashData(); renderSection(); }

document.addEventListener("input", (ev) => {
  const form = ev.target.closest && ev.target.closest(".bill-form");
  if (form) refreshBillForm(form);
  if (ev.target.id === "apptSearch" || ev.target.id === "billSearch") {
    if (ev.target.id === "apptSearch") apptSearch = ev.target.value;
    else billSearch = ev.target.value;
    const pos = ev.target.selectionStart;
    renderSection();
    const again = $("#" + ev.target.id);
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
  }
});

document.addEventListener("change", async (ev) => {
  const t = ev.target;
  if (t.id === "rangeSel") { apptFilter.range = t.value; renderSection(); }
  if (t.id === "deptSel") { apptFilter.dept = t.value; renderSection(); }
  if (t.id === "billReportDate") { billReportDate = t.value || todayStr(); renderSection(); }
  if (t.dataset.apptStatus && sb) {
    await sb.from("appointments").update({ status: t.value }).eq("id", t.dataset.apptStatus);
    await logActivity("appointment_status", t.value);
    await reloadDash();
  }
  if (t.dataset.pharmaStock && sb) {
    const qty = Math.max(0, Math.floor(Number(t.value) || 0));
    await sb.from("pharmacy").update({ stock_qty: qty }).eq("id", t.dataset.pharmaStock);
    await logActivity("pharmacy_stock", String(qty));
    await reloadDash();
  }
  if (t.dataset.wardOcc && sb) {
    const ward = dashData.wards.find((w) => w.id === t.dataset.wardOcc);
    const occ = Math.max(0, Math.min(ward ? ward.total_beds : 0, Math.floor(Number(t.value) || 0)));
    await sb.from("wards").update({ occupied_beds: occ }).eq("id", t.dataset.wardOcc);
    await logActivity("ward_update", String(occ));
    await reloadDash();
  }
});

document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.dataset.section) { activeSection = t.dataset.section; renderSection(); }
  if (t.hasAttribute("data-refresh")) { await reloadDash(); return; }
  if (t.dataset.offerToggle && sb) {
    const o = dashData.offers.find((x) => x.id === t.dataset.offerToggle);
    if (o) { await sb.from("offers").update({ is_active: !o.is_active }).eq("id", o.id);
      await logActivity("offer_toggle", o.title || o.id); await reloadDash(); }
  }
  if (t.dataset.pharmaDel && sb && confirm(L("यह आइटम हटा दें?", "Delete this item?"))) {
    await sb.from("pharmacy").delete().eq("id", t.dataset.pharmaDel);
    await logActivity("pharmacy_delete", t.dataset.pharmaDel);
    await reloadDash();
  }
  if (t.id === "csvBtn") exportCsv();
  if (t.id === "printApptBtn") window.print();
  if (t.dataset.offerDel && sb && confirm("Ye offer delete kar dein?")) {
    await sb.from("offers").delete().eq("id", t.dataset.offerDel);
    await logActivity("offer_delete", t.dataset.offerDel);
    await reloadDash();
  }
  if (t.dataset.doctorDel && sb && confirm("Ye doctor list se hata dein?")) {
    await sb.from("doctors").delete().eq("id", t.dataset.doctorDel);
    await logActivity("doctor_delete", t.dataset.doctorDel);
    await reloadDash();
  }
  if (t.dataset.edit) {
    const [kind, id] = t.dataset.edit.split(":");
    editing = { [kind]: id };
    if (kind === "doctor" && activeSection !== "doctors") activeSection = "doctors";
    renderSection();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (t.hasAttribute("data-edit-cancel")) { editing = {}; renderSection(); }
  if (t.hasAttribute("data-item-add")) {
    const rows = t.closest("form").querySelector(".item-rows");
    rows.insertAdjacentHTML("beforeend", itemRow());
    refreshBillForm(t.closest("form"));
  }
  if (t.hasAttribute("data-item-remove")) {
    const form = t.closest("form"), rows = form.querySelectorAll(".item-row");
    if (rows.length > 1) t.closest(".item-row").remove();
    refreshBillForm(form);
  }
  if (t.dataset.billPrint || t.dataset.billThermal || t.dataset.billDup) {
    const id = t.dataset.billPrint || t.dataset.billThermal || t.dataset.billDup;
    const b = dashData.bills.find((x) => x.id === id);
    if (b) printBill(b, t.dataset.billThermal ? "thermal" : "a4", !!t.dataset.billDup);
  }
  if (t.dataset.billPay) {
    editing = { payment: t.dataset.billPay }; renderSection();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (t.dataset.billCancel && sb) {
    const b = dashData.bills.find((x) => x.id === t.dataset.billCancel);
    const reason = prompt(L("बिल रद्द करने का कारण लिखें:", "Enter the reason for cancelling this bill:"));
    if (b && reason !== null) {
      let refund = num(prompt(
        L("मरीज को कितना पैसा वापस किया? (₹)", "How much was refunded to the patient? (₹)"),
        String(billPaid(b))));
      if (refund < 0 || refund > billPaid(b) + 0.005) {
        alert(L("वापसी मिली रकम से ज़्यादा नहीं हो सकती।", "Refund cannot exceed the amount received."));
        return;
      }
      let res = await sb.from("bills").update({
        is_cancelled: true, status: "cancelled", cancel_reason: reason.trim(),
        refund_amount: refund, cancelled_at: new Date().toISOString()
      }).eq("id", b.id);
      if (res.error && /column|schema cache/i.test(res.error.message || ""))
        res = await sb.from("bills").update({
          status: "cancelled",
          notes: ((b.notes || "") + " | Cancelled: " + reason.trim() +
            (refund ? " | Refund: " + refund : "")).trim()
        }).eq("id", b.id);
      if (res.error) { alert(L("सेव नहीं हुआ: ", "Could not save: ") + res.error.message); return; }
      await logActivity("bill_cancel", billNoLabel(b) + " " + reason.trim());
      await reloadDash();
    }
  }
  if (t.dataset.billRestore && sb) {
    const b = dashData.bills.find((x) => x.id === t.dataset.billRestore);
    if (b && confirm(L("यह बिल वापस चालू करें?", "Restore this bill?"))) {
      const restored = { ...b, is_cancelled: false, status: "pending" };
      let res = await sb.from("bills").update({
        is_cancelled: false, cancel_reason: "", refund_amount: 0, cancelled_at: null,
        status: billStatusKey(restored)
      }).eq("id", b.id);
      if (res.error && /column|schema cache/i.test(res.error.message || ""))
        res = await sb.from("bills").update({ status: billStatusKey(restored) }).eq("id", b.id);
      if (res.error) { alert(L("सेव नहीं हुआ: ", "Could not save: ") + res.error.message); return; }
      await logActivity("bill_restore", billNoLabel(b));
      await reloadDash();
    }
  }
  if (t.dataset.billDel && sb && confirm(L("यह बिल हटा दें?", "Delete this bill?"))) {
    await sb.from("bills").delete().eq("id", t.dataset.billDel);
    await logActivity("bill_delete", t.dataset.billDel);
    await reloadDash();
  }
  if (t.dataset.wardDel && sb && confirm("Ye ward delete kar dein?")) {
    await sb.from("wards").delete().eq("id", t.dataset.wardDel);
    await logActivity("ward_delete", t.dataset.wardDel);
    await reloadDash();
  }
  if (t.dataset.apptDel && sb && confirm("Ye appointment delete kar dein?")) {
    await sb.from("appointments").delete().eq("id", t.dataset.apptDel);
    await logActivity("appointment_delete", t.dataset.apptDel);
    await reloadDash();
  }
  if (t.dataset.staffToggle && sb) {
    const x = dashData.staff.find((y) => y.id === t.dataset.staffToggle);
    if (x && confirm(x.is_active ? "Is staff ka login band kar dein?" : "Is staff ka login chalu kar dein?")) {
      const { error } = await sb.from("profiles")
        .update({ is_active: !x.is_active }).eq("id", x.id);
      if (error) { alert("Save nahi hua: " + error.message); return; }
      await logActivity("staff_toggle", x.full_name || x.id);
      await reloadDash();
    }
  }
  if (t.dataset.staffDel && sb && confirm("Staff profile delete kar dein? Login band ho jayega.")) {
    const { error } = await sb.from("profiles").delete().eq("id", t.dataset.staffDel);
    if (error) { alert("Delete nahi hua: " + error.message); return; }
    await logActivity("staff_delete", t.dataset.staffDel);
    await reloadDash();
  }
  if (t.dataset.staffReset && sb) {
    const em = t.dataset.staffReset;
    if (confirm(em + " par password reset link bhejein?")) {
      const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
      alert(error ? "Link nahi gaya: " + error.message : "Password reset link " + em + " par bhej diya gaya hai.");
      if (!error) await logActivity("staff_password_reset", em);
    }
  }
  if (t.dataset.pendingStaffDel != null) {
    const list = JSON.parse(localStorage.getItem("anvi_pending_staff") || "[]");
    list.splice(Number(t.dataset.pendingStaffDel), 1);
    localStorage.setItem("anvi_pending_staff", JSON.stringify(list));
    renderSection();
  }
});

document.addEventListener("submit", async (ev) => {
  const id = ev.target.id;
  if (!["walkinForm", "offerForm", "doctorForm", "pharmaForm", "billForm", "paymentForm", "staffForm", "staffEditForm", "wardForm", "wardEditForm", "billEditForm", "doctorEditForm", "apptEditForm", "contentForm"].includes(id)) return;
  ev.preventDefault();
  if (!sb) { alert("Demo mode hai — Supabase config dalne ke baad ye save hoga."); return; }
  const submitBtn = ev.target.querySelector('button[type="submit"]');
  if (submitBtn && submitBtn.disabled) return;
  if (submitBtn) submitBtn.disabled = true;
  const f = new FormData(ev.target);
  const done = () => { if (submitBtn) submitBtn.disabled = false; };
  let res;
  if (id === "walkinForm") {
    if (!validPhone(f.get("phone"))) {
      alert(L("सही 10 अंक का मोबाइल नंबर डालें।", "Please enter a correct 10-digit mobile number."));
      done(); return;
    }
    res = await sb.from("appointments").insert({
      patient_name: String(f.get("patient_name")).trim(),
      phone: cleanPhone(f.get("phone")),
      department: String(f.get("department")),
      problem: String(f.get("problem") || ""),
      preferred_date: todayStr(), source: "walkin",
      status: "confirmed", token_no: makeToken(), created_by: session.user.id
    });
  } else if (id === "offerForm") {
    res = await sb.from("offers").insert({
      title: String(f.get("title")).trim(),
      discount_text: String(f.get("discount_text") || ""),
      description: String(f.get("description") || ""), audience: "staff"
    });
  } else if (id === "doctorForm") {
    res = await sb.from("doctors").insert({
      name: String(f.get("name")).trim(),
      department: String(f.get("department")).trim(),
      timing: String(f.get("timing") || ""),
      fees: f.get("fees") ? Number(f.get("fees")) : null
    });
  } else if (id === "pharmaForm") {
    res = await sb.from("pharmacy").insert({
      item_name: String(f.get("item_name")).trim(),
      stock_qty: Math.max(0, Math.floor(Number(f.get("stock_qty") || 0))),
      unit: String(f.get("unit") || "").trim(),
      low_stock_at: Math.max(0, Math.floor(Number(f.get("low_stock_at") || 5)))
    });
  } else if (id === "billForm" || id === "billEditForm") {
    const existing = id === "billEditForm"
      ? dashData.bills.find((x) => x.id === String(f.get("id"))) : null;
    const c = collectBill(ev.target, existing);
    if (c.items.some((i) => i.rate < 0) || c.discount < 0 ||
        (f.get("patient_phone") && !validPhone(f.get("patient_phone")))) {
      alert(L("रकम/मोबाइल नंबर सही डालें।", "Please enter a correct amount / mobile number."));
      done(); return;
    }
    if (!c.items.length) { alert(L("कम से कम एक सेवा जोड़ें।", "Add at least one service.")); done(); return; }
    if (c.discount > c.subtotal) { alert(L("छूट कुल रकम से ज़्यादा नहीं हो सकती।", "Discount cannot exceed the subtotal.")); done(); return; }
    if (c.paid > c.amount + 0.005) { alert(L("मिला भुगतान देय रकम से ज़्यादा है।", "Amount received exceeds the net payable.")); done(); return; }
    res = await saveBill(c.payload, existing ? existing.id : null);
  } else if (id === "paymentForm") {
    const b = dashData.bills.find((x) => x.id === String(f.get("id")));
    if (!b) { done(); return; }
    const amt = num(f.get("pay_amount"));
    if (amt <= 0) { alert(L("सही रकम डालें।", "Enter a valid amount.")); done(); return; }
    if (amt > billDue(b) + 0.005) {
      alert(L("भुगतान शेष बकाया से ज़्यादा है।", "Payment exceeds the balance due."));
      done(); return;
    }
    const payments = [...billPayments(b), {
      date: String(f.get("pay_date") || todayStr()), amount: amt,
      method: String(f.get("pay_method") || "Cash"),
      by: profile ? profile.full_name : ""
    }];
    const paid = payments.reduce((sum, x) => sum + x.amount, 0);
    const net = billNet(b);
    const status = net - paid <= 0.005 ? "paid" : paid > 0 ? "partial" : "pending";
    res = await sb.from("bills").update({ payments, paid_amount: paid, status }).eq("id", b.id);
    if (res.error && /column|schema cache/i.test(res.error.message || ""))
      res = await sb.from("bills").update({ paid_amount: paid, status }).eq("id", b.id);
  } else if (id === "staffForm") {
    const list = JSON.parse(localStorage.getItem("anvi_pending_staff") || "[]");
    list.push({
      full_name: String(f.get("full_name")).trim(),
      email: String(f.get("email")).trim(),
      role: String(f.get("role")), phone: String(f.get("phone") || "").trim()
    });
    localStorage.setItem("anvi_pending_staff", JSON.stringify(list));
    alert("Staff pending list me jud gaya. Login chalu karne ke liye Supabase Authentication me isi email se user banao, fir yahan role/active set karo.");
    renderSection(); done(); return;
  } else if (id === "staffEditForm") {
    const staffPhone = cleanPhone(f.get("phone"));
    if (staffPhone && !validPhone(staffPhone)) {
      alert(L("सही 10 अंक का मोबाइल नंबर डालें।", "Please enter a correct 10-digit mobile number."));
      done(); return;
    }
    const upd = {
      full_name: String(f.get("full_name")).trim(),
      role: String(f.get("role")),
      phone: staffPhone,
      is_active: f.get("is_active") === "true"
    };
    const em = String(f.get("email") || "").trim();
    if (em) upd.email = em;
    res = await sb.from("profiles").update(upd).eq("id", String(f.get("id")));
    if (res.error && upd.email) { delete upd.email; res = await sb.from("profiles").update(upd).eq("id", String(f.get("id"))); }
  } else if (id === "wardForm") {
    if (Number(f.get("occupied_beds") || 0) > Number(f.get("total_beds") || 0)) {
      alert("Bhare beds kul beds se zyada nahi ho sakte."); done(); return;
    }
    res = await sb.from("wards").insert({
      name: String(f.get("name")).trim(),
      ward_type: String(f.get("ward_type") || "General").trim() || "General",
      total_beds: Number(f.get("total_beds") || 0),
      occupied_beds: Number(f.get("occupied_beds") || 0)
    });
  } else if (id === "wardEditForm") {
    const total = Number(f.get("total_beds") || 0), occ = Number(f.get("occupied_beds") || 0);
    if (occ > total) { alert("Bhare beds kul beds se zyada nahi ho sakte."); done(); return; }
    res = await sb.from("wards").update({
      name: String(f.get("name")).trim(),
      ward_type: String(f.get("ward_type") || "General").trim() || "General",
      total_beds: total, occupied_beds: occ
    }).eq("id", String(f.get("id")));
  } else if (id === "doctorEditForm") {
    res = await sb.from("doctors").update({
      name: String(f.get("name")).trim(),
      department: String(f.get("department")).trim(),
      qualification: String(f.get("qualification") || ""),
      timing: String(f.get("timing") || ""),
      fees: f.get("fees") ? Number(f.get("fees")) : null,
      is_active: f.get("is_active") === "true"
    }).eq("id", String(f.get("id")));
  } else if (id === "apptEditForm") {
    if (!validPhone(f.get("phone"))) {
      alert(L("सही 10 अंक का मोबाइल नंबर डालें।", "Please enter a correct 10-digit mobile number."));
      done(); return;
    }
    res = await sb.from("appointments").update({
      patient_name: String(f.get("patient_name")).trim(),
      age: f.get("age") ? Number(f.get("age")) : null,
      phone: cleanPhone(f.get("phone")),
      department: String(f.get("department")),
      preferred_date: String(f.get("preferred_date") || todayStr()),
      preferred_time: String(f.get("preferred_time") || ""),
      problem: String(f.get("problem") || ""),
      status: String(f.get("status")),
      opd_note: String(f.get("opd_note") || ""),
      followup_date: f.get("followup_date") || null
    }).eq("id", String(f.get("id")));
  } else if (id === "contentForm") {
    const value = {
      address: String(f.get("address") || "").trim(),
      statsNote: String(f.get("statsNote") || "").trim(),
      facilities: String(f.get("facilities") || "").split("\n").map((x) => x.trim()).filter(Boolean),
      stories: String(f.get("stories") || "").split("\n").map((line) => {
        const i = line.indexOf("|");
        return i < 0 ? { name: "", text: line.trim() }
          : { name: line.slice(0, i).trim(), text: line.slice(i + 1).trim() };
      }).filter((x) => x.text)
    };
    res = await sb.from("site_content").upsert({ key: "home", value });
    if (!res.error) { siteContent = value; contentTableReady = true; renderPublic(); }
    else if (/site_content|schema cache|does not exist/i.test(res.error.message || "")) {
      alert("Save nahi hua: site_content table database me nahi hai. Pehle site-content-migration.sql Supabase SQL Editor me chalao.");
      done(); return;
    }
  }
  if (res && res.error) { alert("Save nahi hua: " + res.error.message); done(); return; }
  editing = {};
  await logActivity(id, "");
  await reloadDash();
});

function exportCsv() {
  const rows = [["Token", "Patient", "Mobile", "Department", "Tareekh", "Status"].map(translateText)];
  filteredAppts().forEach((a) => rows.push(
    [a.token_no || "", a.patient_name, a.phone, translateText(a.department), a.preferred_date, translateText(a.status)]));
  const safe = (c) => { const v = String(c == null ? "" : c);
    return (/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""'); };
  const csv = rows.map((r) => r.map((c) => '"' + safe(c) + '"').join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
  a.download = "anvi-appointments-" + todayStr() + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Anvi Sahayak chat assistant ----------
   Patient ke aam sawalon ke jawab website ke asal data se deta hai.
   Koi bahari library nahi, isliye page slow nahi hota. Jawab usi
   bhasha me milta hai jisme patient likhta hai: Devanagari Hindi,
   Roman Hindi ya English. Jo jaankari pakki nahi, wo nahi banata —
   call karne ko kehta hai. */
const CHAT_MAPS = "https://maps.app.goo.gl/nkhMRA9SGQqfYhkSA";
const chatPhone1 = () => CFG.PHONE_1 || "8840466534";
const chatPhone2 = () => CFG.PHONE_2 || "8081495393";
const chatInsta = () => CFG.INSTAGRAM || "anvi__hospital";
let chatEls = null;
let chatOpened = false;

const CHAT_UI = {
  hi: { name: "अन्वी सहायक", sub: "Anvi Hospital की जानकारी",
    placeholder: "अपना सवाल लिखें…", send: "भेजें", close: "चैट बंद करें",
    open: "अन्वी सहायक से बात करें",
    welcome: "नमस्ते! मैं अन्वी सहायक हूँ। डॉक्टर का समय, फ़ीस, अपॉइंटमेंट या रास्ते के बारे में पूछिए।",
    quick: ["डॉक्टर का समय", "फ़ीस कितनी है", "अपॉइंटमेंट कैसे लूँ", "रास्ता बताओ"] },
  en: { name: "Anvi Assistant", sub: "Anvi Hospital information",
    placeholder: "Type your question…", send: "Send", close: "Close chat",
    open: "Chat with Anvi Assistant",
    welcome: "Hello! I am the Anvi Assistant. Ask me about doctor timings, fees, appointments or directions.",
    quick: ["Doctor timings", "What are the fees?", "How do I book an appointment?", "Show me directions"] }
};

function chatRealDoctors() {
  const list = (doctors || []).filter((d) =>
    d && d.is_active !== false && !d.is_demo && !/^demo/i.test(String(d.name || "")));
  return list.length ? list : [{ name: CFG.DOCTOR_NAME || "Dr. Pawan Kumar Yadav",
    department: CFG.DOCTOR_DEPT || "Surgery", timing: "", fees: null }];
}
function chatDoctorLines(lang, only) {
  const T = {
    hi: { timing: "समय", fees: "फ़ीस", noTiming: "समय जल्द अपडेट होगा",
      noFees: "फ़ीस जल्द अपडेट होगी" },
    roman: { timing: "Samay", fees: "Fees", noTiming: "samay jald update hoga",
      noFees: "fees jald update hogi" },
    en: { timing: "Timing", fees: "Fees", noTiming: "timing will be updated soon",
      noFees: "fees will be updated soon" }
  }[lang];
  return (only || chatRealDoctors()).map((d) => {
    const bits = [d.name + (d.department ? " (" + d.department + ")" : "")];
    bits.push(T.timing + ": " + (d.timing ? d.timing : T.noTiming));
    bits.push(T.fees + ": " + (d.fees != null && d.fees !== "" ? money(d.fees) : T.noFees));
    return "• " + bits.join("\n  ");
  }).join("\n");
}
function chatDetectLang(s) {
  if (/[\u0900-\u097F]/.test(s)) return "hi";
  const q = " " + s.toLowerCase() + " ";
  const roman = [" kya ", " hai ", " kab ", " kaise ", " kitni ", " kitna ",
    " batao ", " chahiye ", " samay ", " raasta ", " rasta ", " pata ",
    " kahan ", " ilaaj ", " bimari ", " dard ", " bukhar ", " dawai ",
    " dawa ", " namaste ", " dhanyavaad ", " aap ", " mujhe ", " mera ",
    " meri ", " khula ", " milna ", " lena ", " lun ", " hoon ", " nahi ",
    " bataiye ", " dikhao ", " jaanch ", " bakaya ", " sampark ",
    " ka ", " ki ", " ke ", " me ", " se ", " par ", " bhi ", " bata "];
  return roman.some((w) => q.includes(w)) ? "roman" : "en";
}
function chatReply(raw) {
  const lang = chatDetectLang(raw);
  const q = " " + String(raw).toLowerCase().replace(/[?.,!।]/g, " ") + " ";
  const has = (...ws) => ws.some((w) => q.includes(w));
  const p1 = chatPhone1(), p2 = chatPhone2();
  const callBtn = { hi: "कॉल करें: ", roman: "Call karein: ", en: "Call: " }[lang];
  const callActions = [
    { label: callBtn + p1, href: "tel:" + p1 },
    { label: callBtn + p2, href: "tel:" + p2 }];
  const say = (hi, roman, en, actions) =>
    ({ text: { hi, roman, en }[lang], actions: actions || [] });

  if (has("emergency", "urgent", "ambulance", "आपातकाल", "एम्बुलेंस",
      "गंभीर", "accident", "behosh", "बेहोश"))
    return say(
      "आपातकाल में ऑनलाइन जवाब का इंतज़ार न करें, तुरंत कॉल करें: " + p1 + " / " + p2 +
        "। गंभीर हालत में नज़दीकी आपातकालीन सेवा / 108 एम्बुलेंस भी बुलाएँ।",
      "Emergency me online jawab ka intezaar na karein, turant call karein: " + p1 + " / " + p2 +
        ". Gambhir haalat me nazdeeki emergency seva / 108 ambulance bhi bulayein.",
      "In an emergency, do not wait for an online reply — call immediately: " + p1 + " / " + p2 +
        ". In a serious condition, also call the nearest emergency service / 108 ambulance.",
      callActions);
  if (has("instagram", "insta", " dm "))
    return say(
      "हमारा Instagram है @" + chatInsta() + " — वहाँ DM कर सकते हैं। अपॉइंटमेंट के लिए वेबसाइट का फ़ॉर्म सबसे तेज़ है।",
      "Hamara Instagram hai @" + chatInsta() + " — wahan DM kar sakte hain. Appointment ke liye website ka form sabse tez hai.",
      "Our Instagram is @" + chatInsta() + " — you can DM us there. The website form is the fastest way to book an appointment.",
      [{ label: "Instagram @" + chatInsta(),
         href: "https://www.instagram.com/" + chatInsta(), blank: true }]);
  if (has("bill", "receipt", "payment", "bakaya", "upi", "card se", "cash", "बिल", "रसीद", "भुगतान", "बकाया"))
    return say(
      "बिल और रसीद अस्पताल के बिलिंग काउंटर से मिलती है। अपने बिल की जानकारी (कुल राशि, जमा राशि, बकाया) जानने के लिए बिल नंबर साथ रखकर कॉल करें: " + p1 + " / " + p2 + "।",
      "Bill aur receipt hospital ke billing counter se milti hai. Apne bill ki jaankari (kul rakam, jama rakam, bakaya) jaanne ke liye bill number saath rakhkar call karein: " + p1 + " / " + p2 + ".",
      "Bills and receipts are available at the hospital billing counter. To ask about your bill (total, paid amount, balance due), please call with your bill number ready: " + p1 + " / " + p2 + ".",
      callActions);
  if (has("report", " lab ", " test ", "tests", "jaanch", "रिपोर्ट", "जाँच", "जांच"))
    return say(
      "रिपोर्ट की जानकारी के लिए कृपया कॉल करें: " + p1 + " / " + p2 +
        "। इस वेबसाइट पर रिपोर्ट डाउनलोड नहीं होती, अस्पताल से ही मिलेगी।",
      "Report ki jaankari ke liye kripya call karein: " + p1 + " / " + p2 +
        ". Is website par report download nahi hoti, hospital se hi milegi.",
      "Please call for report information: " + p1 + " / " + p2 +
        ". Reports cannot be downloaded from this website; they are given at the hospital.",
      callActions);
  /* Kisi khaas doctor ka naam liya ho to sirf usi ki jaankari */
  const named = chatRealDoctors().filter((d) =>
    String(d.name || "").toLowerCase().split(/\s+/)
      .some((w) => w.length > 3 && w !== "kumar" && q.includes(w)));
  if (has("fees", "fee ", "charge", "price", "cost", "kitna paisa",
      "फ़ीस", "फीस", "कितना पैसा", "कितने रुपये"))
    return say(
      "फ़ीस की जानकारी:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nपक्की जानकारी के लिए कॉल करें: " + p1,
      "Fees ki jaankari:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nPakki jaankari ke liye call karein: " + p1,
      "Fee information:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nPlease call to confirm: " + p1,
      callActions);
  if (has("timing", "time", "samay", "kab ", "khula", "open", "opd", "baje",
      "समय", "कब", "खुला", "बजे", "milne", "visiting", "मिलने"))
    return say(
      "डॉक्टर का समय:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nआने से पहले कॉल करके पक्का कर लें: " + p1,
      "Doctor ka samay:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nAane se pehle call karke pakka kar lein: " + p1,
      "Doctor timings:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nPlease call before coming to confirm: " + p1,
      callActions);
  if (has("mera token", "token status", "mera number", "kab aayega", "mera appointment",
      "मेरा टोकन", "मेरा नंबर"))
    return say(
      "अपने टोकन की स्थिति जानने के लिए टोकन नंबर साथ रखकर कॉल करें: " + p1 + " / " + p2 +
        "। वेबसाइट पर टोकन की स्थिति नहीं दिखती, ताकि आपकी जानकारी सुरक्षित रहे।",
      "Apne token ki sthiti jaanne ke liye token number saath rakhkar call karein: " + p1 + " / " + p2 +
        ". Website par token ki sthiti nahi dikhti, taaki aapki jaankari surakshit rahe.",
      "To check your token status, please call with your token number ready: " + p1 + " / " + p2 +
        ". Token status is not shown on the website, to keep your information safe.",
      callActions);
  if (has("bed", "ward", "bharti", "admit", "admission", "बेड", "वार्ड", "भर्ती"))
    return say(
      "बेड और भर्ती की ताज़ा जानकारी के लिए कॉल करें: " + p1 + " / " + p2 +
        "। बेड की स्थिति बदलती रहती है, इसलिए मैं यहाँ पक्का नहीं बता सकता।",
      "Bed aur bharti ki taaza jaankari ke liye call karein: " + p1 + " / " + p2 +
        ". Bed ki sthiti badalti rehti hai, isliye main yahan pakka nahi bata sakta.",
      "Please call for the latest bed and admission information: " + p1 + " / " + p2 +
        ". Bed availability keeps changing, so I cannot confirm it here.",
      callActions);
  if (has("seva", "service", "services", "suvidha", "facility", "सेवा", "सुविधा")) {
    const depts = [...new Set(chatRealDoctors().map((d) => d.department).filter(Boolean))];
    return say(
      "हमारे विभाग: " + (depts.join(", ") || "जानकारी के लिए कॉल करें") +
        "। किसी खास सेवा की पक्की जानकारी के लिए कॉल करें: " + p1,
      "Hamare department: " + (depts.join(", ") || "jaankari ke liye call karein") +
        ". Kisi khaas seva ki pakki jaankari ke liye call karein: " + p1,
      "Our departments: " + (depts.join(", ") || "please call for information") +
        ". Please call to confirm any specific service: " + p1,
      [{ label: { hi: "अपॉइंटमेंट फ़ॉर्म खोलें", roman: "Appointment form kholein",
                   en: "Open appointment form" }[lang], href: "#appointment", goto: true },
       { label: callBtn + p1, href: "tel:" + p1 }]);
  }
  if (has("appointment", " book ", "booking", "token", "अपॉइंटमेंट", "बुक", "टोकन"))
    return say(
      "अपॉइंटमेंट ऐसे लें:\n1. नीचे वाले बटन से फ़ॉर्म खोलें\n2. नाम, मोबाइल नंबर और तारीख़ भरें\n3. भेजने पर टोकन नंबर मिलेगा\nअस्पताल से कॉल करके समय पक्का किया जाएगा। चाहें तो कॉल करके भी अपॉइंटमेंट ले सकते हैं: " + p1,
      "Appointment aise lein:\n1. Neeche wale button se form kholein\n2. Naam, mobile number aur tareekh bharein\n3. Bhejne par token number milega\nHospital se call karke samay pakka kiya jayega. Chaahein to call karke bhi appointment le sakte hain: " + p1,
      "To book an appointment:\n1. Open the form with the button below\n2. Fill in your name, mobile number and date\n3. You will get a token number on submitting\nThe hospital will call to confirm the time. You can also book by calling: " + p1,
      [{ label: { hi: "अपॉइंटमेंट फ़ॉर्म खोलें", roman: "Appointment form kholein",
                   en: "Open appointment form" }[lang], href: "#appointment", goto: true },
       { label: callBtn + p1, href: "tel:" + p1 }]);
  if (has("pata", "address", "raasta", "rasta", "kahan", "location", "map",
      "direction", "route", "reach", "where", "पता", "रास्ता", "कहाँ", "कहां"))
    return say(
      "Anvi Hospital & Surgical Centre, Barabanki। रास्ता देखने के लिए नीचे Google Maps वाला बटन दबाएँ। पहुँचने में दिक्कत हो तो कॉल करें: " + p1,
      "Anvi Hospital & Surgical Centre, Barabanki. Raasta dekhne ke liye neeche Google Maps wala button dabayein. Pahunchne me dikkat ho to call karein: " + p1,
      "Anvi Hospital & Surgical Centre, Barabanki. Tap the Google Maps button below for directions. If you have trouble reaching us, call: " + p1,
      [{ label: { hi: "📍 Google Maps पर रास्ता देखें", roman: "📍 Google Maps par raasta dekho",
                   en: "📍 Get directions on Google Maps" }[lang], href: CHAT_MAPS, blank: true },
       { label: callBtn + p1, href: "tel:" + p1 }]);
  if (has("number", "phone", "call", "sampark", "contact", "नंबर", "कॉल", "संपर्क"))
    return say(
      "हमसे संपर्क करें:\n• कॉल: " + p1 + "\n• कॉल: " + p2 +
        "\n• Instagram: @" + chatInsta(),
      "Hamse sampark karein:\n• Call: " + p1 + "\n• Call: " + p2 +
        "\n• Instagram: @" + chatInsta(),
      "Contact us:\n• Call: " + p1 + "\n• Call: " + p2 +
        "\n• Instagram: @" + chatInsta(),
      callActions);
  /* Dawai/dosage ki salah kabhi nahi — doctor ka naam saath ho tab bhi
     pehle ye jawab, doctor list nahi */
  if (has("dawai", "dawa", "dosage", "dose", "tablet", "goli", "injection",
      "दवाई", "दवा", "गोली", "इंजेक्शन"))
    return say(
      "बीमारी और दवाई की सलाह मैं नहीं दे सकता — यह डॉक्टर ही जाँच करके बता सकते हैं। अपॉइंटमेंट लें या कॉल करें: " + p1 +
        "। हालत गंभीर हो तो तुरंत कॉल करें।",
      "Bimari aur dawai ki salah main nahi de sakta — ye doctor hi jaanch karke bata sakte hain. Appointment lein ya call karein: " + p1 +
        ". Haalat gambhir ho to turant call karein.",
      "I cannot advise on illness or medicine — only a doctor can do that after examining you. Please book an appointment or call: " + p1 +
        ". If the condition is serious, call immediately.",
      callActions);
  if (named.length || has("doctor", "डॉक्टर", "department", "vibhag",
      "विभाग", "surgery", "ilaaj", "इलाज"))
    return say(
      "हमारे डॉक्टर:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nअपॉइंटमेंट के लिए फ़ॉर्म भरें या कॉल करें: " + p1,
      "Hamare doctors:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nAppointment ke liye form bharein ya call karein: " + p1,
      "Our doctors:\n" + chatDoctorLines(lang, named.length ? named : null) +
        "\nFill the form or call to book an appointment: " + p1,
      [{ label: { hi: "अपॉइंटमेंट फ़ॉर्म खोलें", roman: "Appointment form kholein",
                   en: "Open appointment form" }[lang], href: "#appointment", goto: true },
       { label: callBtn + p1, href: "tel:" + p1 }]);
  if (has("dawai", "dawa", "dosage", "dard", "bukhar", "bimari",
      "दवाई", "दर्द", "बुखार", "बीमारी"))
    return say(
      "बीमारी और दवाई की सलाह मैं नहीं दे सकता — यह डॉक्टर ही जाँच करके बता सकते हैं। अपॉइंटमेंट लें या कॉल करें: " + p1 +
        "। हालत गंभीर हो तो तुरंत कॉल करें।",
      "Bimari aur dawai ki salah main nahi de sakta — ye doctor hi jaanch karke bata sakte hain. Appointment lein ya call karein: " + p1 +
        ". Haalat gambhir ho to turant call karein.",
      "I cannot advise on illness or medicine — only a doctor can do that after examining you. Please book an appointment or call: " + p1 +
        ". If the condition is serious, call immediately.",
      callActions);
  if (has("namaste", "hello", " hi ", "hey", "नमस्ते", "हेलो"))
    return say(
      "नमस्ते! डॉक्टर का समय, फ़ीस, अपॉइंटमेंट या रास्ते के बारे में पूछिए, या नीचे वाले बटन दबाइए।",
      "Namaste! Doctor ka samay, fees, appointment ya raaste ke baare me poochhiye, ya neeche wale button dabaiye.",
      "Hello! Ask me about doctor timings, fees, appointments or directions, or tap a button below.");
  if (has("dhanyavaad", "thanks", "thank", "shukriya", "धन्यवाद", "शुक्रिया"))
    return say(
      "धन्यवाद! आपकी सेहत, हमारी ज़िम्मेदारी। ज़रूरत पड़े तो कॉल करें: " + p1,
      "Dhanyavaad! Aapki sehat, hamari zimmedari. Zaroorat pade to call karein: " + p1,
      "Thank you! Your health, our responsibility. Call us if you need anything: " + p1,
      callActions);
  return say(
    "यह जानकारी मेरे पास नहीं है, गलत जानकारी नहीं दूँगा। कृपया अस्पताल में कॉल करके पूछ लें: " + p1 + " / " + p2 +
      "। मैं डॉक्टर का समय, फ़ीस, अपॉइंटमेंट और रास्ता बता सकता हूँ।",
    "Ye jaankari mere paas nahi hai, galat jaankari nahi dunga. Kripya hospital me call karke poochh lein: " + p1 + " / " + p2 +
      ". Main doctor ka samay, fees, appointment aur raasta bata sakta hoon.",
    "I do not have that information, and I will not guess. Please call the hospital and ask: " + p1 + " / " + p2 +
      ". I can help with doctor timings, fees, appointments and directions.",
    callActions);
}

function chatAddMsg(text, who, actions) {
  const box = chatEls.msgs;
  const row = document.createElement("div");
  row.className = "chat-row " + who;
  const bubble = document.createElement("div");
  bubble.className = "chat-bubble";
  bubble.innerHTML = esc(text).replace(/\n/g, "<br>");
  if (actions && actions.length) {
    const wrap = document.createElement("div");
    wrap.className = "chat-actions";
    actions.forEach((a) => {
      const link = document.createElement("a");
      link.className = "chat-action-btn";
      link.textContent = a.label;
      link.href = a.href;
      if (a.blank) { link.target = "_blank"; link.rel = "noopener"; }
      if (a.goto) link.addEventListener("click", () => chatToggle(false));
      wrap.appendChild(link);
    });
    bubble.appendChild(wrap);
  }
  row.appendChild(bubble);
  box.appendChild(row);
  box.scrollTop = box.scrollHeight;
}
function chatAsk(text) {
  const clean = String(text || "").trim();
  if (!clean) return;
  chatAddMsg(clean, "user");
  const reply = chatReply(clean);
  setTimeout(() => chatAddMsg(reply.text, "bot", reply.actions), 250);
}
function chatToggle(open) {
  if (!chatEls) return;
  const showIt = open == null ? chatEls.win.classList.contains("hidden") : open;
  chatEls.win.classList.toggle("hidden", !showIt);
  chatEls.fab.setAttribute("aria-expanded", showIt ? "true" : "false");
  if (showIt) {
    if (!chatOpened) {
      chatOpened = true;
      chatAddMsg(CHAT_UI[LANG].welcome, "bot");
    }
    setTimeout(() => chatEls.input.focus(), 60);
  } else if (open === false) {
    chatEls.fab.focus();
  }
}
/* Website ki bhasha badle to chat ka header/button bhi badal jayein;
   purane message jis bhasha me the, usi me rahenge. */
function updateChatLang() {
  if (!chatEls) return;
  const ui = CHAT_UI[LANG];
  chatEls.name.textContent = ui.name;
  chatEls.sub.textContent = ui.sub;
  chatEls.input.placeholder = ui.placeholder;
  chatEls.send.textContent = ui.send;
  chatEls.close.setAttribute("aria-label", ui.close);
  chatEls.fab.setAttribute("aria-label", ui.open);
  chatEls.quick.innerHTML = "";
  ui.quick.forEach((label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chat-quick-btn";
    b.textContent = label;
    b.addEventListener("click", () => chatAsk(label));
    chatEls.quick.appendChild(b);
  });
}
function initChat() {
  const root = document.createElement("div");
  root.id = "anviChat";
  root.setAttribute("data-no-i18n", "");
  root.innerHTML = `
    <button type="button" id="chatFab" class="chat-fab" aria-haspopup="dialog" aria-expanded="false">
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
      </svg>
    </button>
    <section id="chatWin" class="chat-win hidden" role="dialog" aria-modal="false" aria-labelledby="chatName">
      <header class="chat-head">
        <img src="logo.svg" alt="" width="40" height="40">
        <div class="chat-head-text">
          <strong id="chatName"></strong>
          <span id="chatSub"></span>
        </div>
        <button type="button" id="chatClose" class="chat-close" aria-label="">✕</button>
      </header>
      <div id="chatMsgs" class="chat-msgs" aria-live="polite"></div>
      <div id="chatQuick" class="chat-quick"></div>
      <form id="chatForm" class="chat-form">
        <input id="chatInput" type="text" autocomplete="off" maxlength="300">
        <button type="submit" id="chatSend" class="chat-send"></button>
      </form>
    </section>`;
  document.body.appendChild(root);
  chatEls = { fab: $("#chatFab", root), win: $("#chatWin", root),
    name: $("#chatName", root), sub: $("#chatSub", root),
    close: $("#chatClose", root), msgs: $("#chatMsgs", root),
    quick: $("#chatQuick", root), form: $("#chatForm", root),
    input: $("#chatInput", root), send: $("#chatSend", root) };
  chatEls.fab.addEventListener("click", () => chatToggle());
  chatEls.close.addEventListener("click", () => chatToggle(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !chatEls.win.classList.contains("hidden")) chatToggle(false);
  });
  chatEls.form.addEventListener("submit", (e) => {
    e.preventDefault();
    chatAsk(chatEls.input.value);
    chatEls.input.value = "";
  });
  updateChatLang();
}

/* ---------- Automatic suvidhaein ---------- */
function initOfflineBanner() {
  const bar = document.createElement("div");
  bar.id = "offlineBar"; bar.className = "offline-bar hidden";
  bar.setAttribute("role", "status");
  document.body.appendChild(bar);
  const update = () => {
    const off = !navigator.onLine;
    bar.classList.toggle("hidden", !off);
    bar.textContent = off
      ? L("इंटरनेट बंद है — पेज खुला रहेगा, लेकिन बुकिंग/लॉगिन के लिए इंटरनेट चाहिए।",
          "You are offline — the page stays open, but booking/login need internet.")
      : "";
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}
/* Share + phone par app install + upar jayein (public page suvidha) */
function initShareInstallTop() {
  const shareBtn = $("#shareHospitalBtn"), msg = $("#shareMsg");
  if (shareBtn) shareBtn.addEventListener("click", async () => {
    const data = { title: "Anvi Hospital & Surgical Centre, Barabanki",
      text: L("Anvi Hospital — appointment, doctor samay aur emergency number:",
              "Anvi Hospital — appointment, doctor timings and emergency numbers:"),
      url: location.origin + location.pathname };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.text + " " + data.url);
      if (msg) msg.textContent = L("लिंक कॉपी हो गया — जहाँ चाहें भेजें।",
        "Link copied — send it anywhere.");
    } catch (e) { /* user ne share band kiya to chup raho */ }
  });
  let installPrompt = null;
  const installBtn = $("#installAppBtn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); installPrompt = e;
    if (installBtn) installBtn.classList.remove("hidden");
  });
  if (installBtn) installBtn.addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try { await installPrompt.userChoice; } catch (e) {}
    installPrompt = null; installBtn.classList.add("hidden");
  });
  window.addEventListener("appinstalled", () => {
    if (installBtn) installBtn.classList.add("hidden");
  });
  const top = document.createElement("button");
  top.type = "button"; top.id = "backTopBtn"; top.className = "back-top hidden";
  top.textContent = "↑"; top.setAttribute("aria-label", L("ऊपर जाएँ", "Back to top"));
  top.title = L("ऊपर जाएँ", "Back to top");
  document.body.appendChild(top);
  const syncTop = () => {
    const pub = $("#publicView");
    const onPublic = pub && !pub.classList.contains("hidden");
    top.classList.toggle("hidden", !(onPublic && window.scrollY > 700));
  };
  window.addEventListener("scroll", syncTop, { passive: true });
  top.addEventListener("click", () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });
  syncTop();
}

/* Akshar size (buzurg mareezon ke liye) + FAQ sab kholein/band + '/' se khoj */
function initReadingAids() {
  const steps = [100, 115, 130];
  let cur = 100;
  try { const s = parseInt(localStorage.getItem("anvi_font"), 10); if (steps.includes(s)) cur = s; } catch (e) {}
  const btn = $("#fontSizeBtn"), msg = $("#fontSizeMsg");
  const applyFont = () => {
    document.documentElement.style.fontSize = cur + "%";
    if (btn) btn.textContent = cur === 100 ? "A" : cur === 115 ? "A+" : "A++";
  };
  applyFont();
  if (btn) btn.addEventListener("click", () => {
    cur = steps[(steps.indexOf(cur) + 1) % steps.length];
    try { localStorage.setItem("anvi_font", String(cur)); } catch (e) {}
    applyFont();
    if (msg) msg.textContent = L("अक्षर आकार " + cur + "%", "Text size " + cur + "%");
  });
  const faqBtn = $("#faqToggleBtn");
  if (faqBtn) faqBtn.addEventListener("click", () => {
    const items = document.querySelectorAll(".faq-list details");
    const open = ![...items].every((d) => d.open);
    items.forEach((d) => { d.open = open; });
    faqBtn.setAttribute("aria-expanded", open ? "true" : "false");
    faqBtn.textContent = open ? L("सब जवाब बंद करें", "Close all answers")
                              : L("सब जवाब खोलें", "Open all answers");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const ae = document.activeElement;
    if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
    const pub = $("#publicView");
    if (!pub || pub.classList.contains("hidden")) return;
    const box = $("#doctorSearch");
    if (box) { e.preventDefault(); box.scrollIntoView({ block: "center" }); box.focus(); }
  });
}


/* Website team 2026-12-29 (06:07) team8: reading progress patti +
   khoj saaf (x) button. Sirf public page; booking/login/billing
   logic se koi lena-dena nahi. */
function initProgressClear() {
  const bar = document.createElement("div");
  bar.id = "readProgress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  const syncBar = () => {
    const pub = $("#publicView");
    const onPublic = pub && !pub.classList.contains("hidden");
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = onPublic && max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 0;
    bar.style.width = pct + "%";
    bar.classList.toggle("hidden", !onPublic);
  };
  window.addEventListener("scroll", syncBar, { passive: true });
  window.addEventListener("resize", syncBar);
  syncBar();
  ["#doctorSearch", "#ailmentSearch"].forEach((sel) => {
    const input = $(sel);
    if (!input || input.dataset.clearReady) return;
    input.dataset.clearReady = "1";
    const wrap = document.createElement("span");
    wrap.className = "search-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "search-clear hidden";
    btn.textContent = "\u00d7";
    /* Dono bhasha ek saath: bhasha badalne par bhi label sahi rahe */
    btn.setAttribute("aria-label", "Khoj saaf karein / Clear search");
    btn.title = "Khoj saaf karein / Clear search";
    wrap.appendChild(btn);
    const sync = () => btn.classList.toggle("hidden", !input.value);
    input.addEventListener("input", sync);
    btn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (sel === "#ailmentSearch") {
        document.querySelectorAll("[data-ailment]").forEach((x) => {
          x.classList.remove("active"); x.setAttribute("aria-pressed", "false");
        });
      }
      sync(); input.focus();
    });
    /* Escape dabane par khoj saaf (keyboard upyogkartaon ke liye) */
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && input.value) { e.preventDefault(); btn.click(); }
    });
    sync();
  });
}

/* Topnav scrollspy: jo section screen par hai, usi link par aria-current.
   Sirf public page; booking/login/billing logic se koi lena-dena nahi. */
function initNavScrollspy() {
  const links = [...document.querySelectorAll('.topnav a[href^="#"]')];
  if (!links.length || !("IntersectionObserver" in window)) return;
  const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const sections = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  if (!sections.length) return;
  const io = new IntersectionObserver((entries) => {
    const pub = $("#publicView");
    if (!pub || pub.classList.contains("hidden")) return;
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.removeAttribute("aria-current"));
      const link = byId.get(en.target.id);
      if (link) link.setAttribute("aria-current", "true");
    });
  }, { rootMargin: "-30% 0px -60% 0px" });
  sections.forEach((s) => io.observe(s));
}
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "https:" && location.hostname !== "localhost") return;
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
/* Dashboard khula ho to har 60 second me data apne aap taaza —
   lekin form bharte samay kabhi nahi, taaki likha hua na ude. */
function startAutoRefresh() {
  setInterval(async () => {
    if (!sb || !profile || document.hidden) return;
    if ($("#dashView").classList.contains("hidden")) return;
    if (Object.keys(editing).length) return;
    const ae = document.activeElement;
    if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
    const y = window.scrollY;
    await loadDashData();
    renderSection();
    window.scrollTo({ top: y });
  }, 60000);
}

/* ---------- Start ---------- */
async function init() {
  document.documentElement.lang = LANG;
  document.title = translateText(ORIG_TITLE);
  updateLangButtons();
  document.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => setLanguage(b.dataset.lang)));
  applyI18n(document.body);
  let i18nQueued = false;
  new MutationObserver(() => {
    if (i18nQueued) return;
    i18nQueued = true;
    requestAnimationFrame(() => { i18nQueued = false; applyI18n(document.body); });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title"] });
  if (!CONFIGURED) $("#demoBanner").classList.remove("hidden");
  const dateInput = $("[name=preferred_date]", $("#apptForm"));
  dateInput.value = todayStr(); dateInput.min = todayStr();
  const maxD = new Date(); maxD.setDate(maxD.getDate() + 90);
  dateInput.max = localDateStr(maxD);
  initOfflineBanner();
  initShareInstallTop();
  initReadingAids();
  initNavScrollspy();
  initProgressClear();
  registerServiceWorker();
  startAutoRefresh();
  $("#apptForm").addEventListener("submit", submitAppointment);
  const cbForm = $("#callbackForm");
  if (cbForm) cbForm.addEventListener("submit", submitCallback);
  const ail = $("#ailmentSearch");
  if (ail) ail.addEventListener("input", () => {
    ailmentQuery = ail.value; renderAilmentResults(); applyI18n(document.body);
  });
  document.querySelectorAll("[data-ailment]").forEach((b) =>
    b.addEventListener("click", () => {
      ailmentQuery = b.dataset.ailment;
      if (ail) ail.value = b.textContent.trim();
      document.querySelectorAll("[data-ailment]").forEach((x) => {
        x.classList.toggle("active", x === b);
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
      renderAilmentResults(); applyI18n(document.body);
    }));
  const docSearch = $("#doctorSearch");
  if (docSearch) docSearch.addEventListener("input", () => {
    doctorQuery = docSearch.value; renderPublic(); applyI18n(document.body);
  });
  const syncChips = () => document.querySelectorAll("[data-date-offset]").forEach((b) => {
    const d = new Date(); d.setDate(d.getDate() + Number(b.dataset.dateOffset));
    const on = dateInput.value === localDateStr(d);
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  document.querySelectorAll("[data-date-offset]").forEach((b) =>
    b.addEventListener("click", () => {
      const d = new Date(); d.setDate(d.getDate() + Number(b.dataset.dateOffset));
      dateInput.value = localDateStr(d); syncChips();
    }));
  dateInput.addEventListener("change", syncChips); syncChips();
  /* Doctor chunte hi department usi doctor ka ho jaye — galat
     department ke saath booking na jaye */
  $("#doctorSelect").addEventListener("change", (e) => {
    const doc = publicDoctors().find((d) => String(d.id) === e.target.value);
    if (doc && doc.department) $("#deptSelect").value = doc.department;
  });
  $("#loginForm").addEventListener("submit", submitLogin);
  $("#navLoginBtn").addEventListener("click", () => show("loginView"));
  $("#backHomeBtn").addEventListener("click", () => show("publicView"));
  $("#navDashBtn").addEventListener("click", openDashboard);
  $("#navLogoutBtn").addEventListener("click", logout);
  show("publicView");
  initChat();
  /* Doctor card aur poora page turant; database peeche se aayega */
  loadPublic();
  loadSupabase();
  whenSb(async () => {
    loadPublic();
    await refreshSession();
    if (session && profile && profile.is_active) await openDashboard();
    else if (session) show("publicView");
    if (sb && sb.auth && sb.auth.onAuthStateChange) {
      sb.auth.onAuthStateChange(async (event) => {
        if (event === "SIGNED_OUT") { session = null; profile = null; show("publicView"); }
        if (event === "TOKEN_REFRESHED") await refreshSession();
      });
    }
  });
}
init();
