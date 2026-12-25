const D = {
  // Navigation
  "Espace etablissement": ["Institution area", "فضاء المؤسسة"],
  "Emission en lot": ["Batch issuance", "الإصدار الجماعي"],
  "Deconnexion": ["Sign out", "تسجيل الخروج"],
  "Administrateur": ["Administrator", "مسؤول"],
  "Emetteur": ["Issuer", "جهة الإصدار"],
  "Reseau Sepolia (test). Aucune donnee personnelle n'est stockee sur la blockchain.": ["Sepolia test network. No personal data is stored on the blockchain.", "شبكة Sepolia التجريبية. لا تُخزَّن أي بيانات شخصية على البلوكشين."],
  // Connexion
  "Acces reserve aux comptes autorises (role emetteur). Connectez votre portefeuille et signez le message de connexion : aucun mot de passe, aucun frais.": ["Access restricted to authorized accounts (issuer role). Connect your wallet and sign the login message: no password, no fees.", "الدخول مخصص للحسابات المصرّح لها (دور جهة الإصدار). اربط محفظتك ووقّع رسالة الدخول: بلا كلمة مرور وبلا رسوم."],
  "Se connecter avec MetaMask": ["Sign in with MetaMask", "تسجيل الدخول عبر MetaMask"],
  "Connexion en cours...": ["Signing in...", "جارٍ تسجيل الدخول..."],
  "Signature annulee dans MetaMask.": ["Signature cancelled in MetaMask.", "تم إلغاء التوقيع في MetaMask."],
  "Ce compte n'a pas le role emetteur.": ["This account does not have the issuer role.", "هذا الحساب لا يملك دور جهة الإصدار."],
  "Contactez l'administrateur de l'etablissement.": ["Contact the institution administrator.", "تواصل مع مسؤول المؤسسة."],
  "Sur telephone, ouvrez ce site dans l'application MetaMask :": ["On a phone, open this site in the MetaMask app:", "على الهاتف، افتح هذا الموقع داخل تطبيق MetaMask:"],
  "Ouvrir dans MetaMask": ["Open in MetaMask", "فتح في MetaMask"],
  "Connexion impossible.": ["Sign-in failed.", "تعذّر تسجيل الدخول."],
  "MetaMask est introuvable. Installez l'extension (ordinateur) ou ouvrez ce site dans l'application MetaMask (telephone).": ["MetaMask not found. Install the extension (desktop) or open this site in the MetaMask app (phone).", "MetaMask غير موجود. ثبّت الإضافة (حاسوب) أو افتح الموقع داخل تطبيق MetaMask (هاتف)."],
  // Formulaire
  "Emettre une attestation": ["Issue an attestation", "إصدار شهادة"],
  "Reserve aux comptes disposant du role emetteur. Les informations ne quittent pas votre navigateur : seule leur empreinte est publiee.": ["Restricted to accounts with the issuer role. The information never leaves your browser: only its fingerprint is published.", "مخصص للحسابات التي تملك دور جهة الإصدار. لا تغادر المعلومات متصفحك: تُنشر بصمتها فقط."],
  "Nom complet": ["Full name", "الاسم الكامل"],
  "Email de l'etudiant": ["Student email", "البريد الإلكتروني للطالب"],
  "Confirmez l'e-mail": ["Confirm email", "تأكيد البريد الإلكتروني"],
  "Reference d'inscription": ["Enrollment reference", "مرجع التسجيل"],
  "Filiere": ["Program", "الشعبة"],
  "Type de diplome": ["Degree type", "نوع الدبلوم"],
  "Licence": ["Bachelor's degree", "إجازة"],
  "Ingénierie": ["Engineering", "هندسة"],
  "Autre": ["Other", "أخرى"],
  "Precisez le type de diplome": ["Specify the degree type", "حدّد نوع الدبلوم"],
  "Titre du diplome": ["Degree title", "عنوان الدبلوم"],
  "Date d'obtention": ["Date awarded", "تاريخ الحصول عليه"],
  "Document PDF (facultatif, chiffre avant envoi)": ["PDF document (optional, encrypted before upload)", "وثيقة PDF (اختيارية، تُشفَّر قبل الرفع)"],
  "Emettre l'attestation": ["Issue attestation", "إصدار الشهادة"],
  "Adresse e-mail invalide (exemple : nom@domaine.com).": ["Invalid email address (example: name@domain.com).", "عنوان بريد إلكتروني غير صالح (مثال: name@domain.com)."],
  "Les deux adresses e-mail ne correspondent pas.": ["The two email addresses do not match.", "عنوانا البريد الإلكتروني غير متطابقين."],
  "Vouliez-vous dire": ["Did you mean", "هل تقصد"],
  "Une attestation liee a cette reference a ete revoquee : nouvelle emission bloquee.": ["An attestation linked to this reference was revoked: new issuance blocked.", "تم إلغاء شهادة مرتبطة بهذا المرجع: الإصدار الجديد محظور."],
  "Un QR code a deja ete genere pour cette reference : nouvelle emission bloquee.": ["A QR code was already generated for this reference: new issuance blocked.", "تم إنشاء رمز QR لهذا المرجع من قبل: الإصدار الجديد محظور."],
  "Connexion a MetaMask...": ["Connecting to MetaMask...", "جارٍ الاتصال بـ MetaMask..."],
  "Chiffrement et envoi IPFS...": ["Encrypting and uploading to IPFS...", "جارٍ التشفير والرفع إلى IPFS..."],
  "Confirmez la transaction dans MetaMask...": ["Confirm the transaction in MetaMask...", "أكّد المعاملة في MetaMask..."],
  "Revocation en cours...": ["Revocation in progress...", "جارٍ الإلغاء..."],
  "Attestation revoquee.": ["Attestation revoked.", "تم إلغاء الشهادة."],
  "Attestation emise": ["Attestation issued", "تم إصدار الشهادة"],
  "Telecharger le QR code": ["Download QR code", "تنزيل رمز QR"],
  "Nouvelle attestation": ["New attestation", "شهادة جديدة"],
  "Empreinte :": ["Fingerprint:", "البصمة:"],
  "Voir la transaction": ["View transaction", "عرض المعاملة"],
  "Revoquer une attestation": ["Revoke an attestation", "إلغاء شهادة"],
  "Collez l'empreinte de l'attestation a invalider.": ["Paste the fingerprint of the attestation to invalidate.", "الصق بصمة الشهادة المراد إبطالها."],
  "Revoquer": ["Revoke", "إلغاء"],
  "Reessayer l'envoi": ["Retry sending", "إعادة محاولة الإرسال"],
  "Envoi de l'e-mail...": ["Sending email...", "جارٍ إرسال البريد..."],
  "E-mail transmis a": ["Email sent to", "تم إرسال البريد إلى"],
  "Si l'adresse n'existe pas, un message d'echec arrivera dans la boite d'envoi. Verifiez aussi le dossier spam.": ["If the address does not exist, a failure notice will arrive in the sender's mailbox. Also check the spam folder.", "إذا كان العنوان غير موجود فستصل رسالة فشل إلى صندوق المُرسِل. تحقق أيضًا من البريد غير المرغوب فيه."],
  "L'e-mail n'a pas pu etre envoye": ["The email could not be sent", "تعذّر إرسال البريد الإلكتروني"],
  "L'attestation est bien emise : telechargez le QR code ou reessayez.": ["The attestation was issued: download the QR code or retry.", "الشهادة صدرت فعلًا: نزّل رمز QR أو أعد المحاولة."],
  // Erreurs du contrat
  "Transaction annulee dans MetaMask.": ["Transaction cancelled in MetaMask.", "تم إلغاء المعاملة في MetaMask."],
  "Cette attestation est deja enregistree.": ["This attestation is already registered.", "هذه الشهادة مسجَّلة مسبقًا."],
  "Empreinte inconnue : aucune attestation ne correspond.": ["Unknown fingerprint: no attestation matches.", "بصمة غير معروفة: لا توجد شهادة مطابقة."],
  "Cette attestation est deja revoquee.": ["This attestation is already revoked.", "هذه الشهادة ملغاة مسبقًا."],
  "Ce compte ne peut pas revoquer cette attestation (emetteur d'origine ou admin requis).": ["This account cannot revoke this attestation (original issuer or admin required).", "لا يمكن لهذا الحساب إلغاء هذه الشهادة (يلزم المُصدِر الأصلي أو المسؤول)."],
  "Une attestation existe deja pour cette reference d'inscription (generee ou revoquee).": ["An attestation already exists for this enrollment reference (issued or revoked).", "توجد شهادة لمرجع التسجيل هذا (صادرة أو ملغاة)."],
  "Le lot est vide.": ["The batch is empty.", "الدفعة فارغة."],
  "Maximum 50 lignes par lot.": ["Maximum 50 rows per batch.", "الحد الأقصى 50 سطرًا لكل دفعة."],
  "Les listes du lot sont incoherentes.": ["The batch lists are inconsistent.", "قوائم الدفعة غير متسقة."],
  "Erreur inconnue.": ["Unknown error.", "خطأ غير معروف."],
  // Lot
  "Importez un fichier CSV (50 lignes maximum). Colonnes : nom, email, reference, filiere, diplome, titre, date (AAAA-MM-JJ). Une seule transaction emet toutes les attestations valides.": ["Import a CSV file (50 rows maximum). Columns: nom, email, reference, filiere, diplome, titre, date (YYYY-MM-DD). A single transaction issues all valid attestations.", "استورد ملف CSV (50 سطرًا كحد أقصى). الأعمدة: nom, email, reference, filiere, diplome, titre, date (YYYY-MM-DD). معاملة واحدة تُصدر كل الشهادات الصالحة."],
  "Telecharger le modele CSV": ["Download CSV template", "تنزيل نموذج CSV"],
  "Fichier CSV": ["CSV file", "ملف CSV"],
  "Fichier vide.": ["Empty file.", "الملف فارغ."],
  "Colonnes manquantes :": ["Missing columns:", "أعمدة ناقصة:"],
  "lignes valides": ["valid rows", "أسطر صالحة"],
  "lignes en erreur": ["rows with errors", "أسطر بها أخطاء"],
  "Statut": ["Status", "الحالة"],
  "Valide": ["Valid", "صالح"],
  "Champ manquant": ["Missing field", "حقل ناقص"],
  "E-mail invalide": ["Invalid email", "بريد إلكتروني غير صالح"],
  "Date invalide (AAAA-MM-JJ)": ["Invalid date (YYYY-MM-DD)", "تاريخ غير صالح (YYYY-MM-DD)"],
  "Reference en double dans le fichier": ["Duplicate reference in the file", "مرجع مكرر في الملف"],
  "Reference deja utilisee ou revoquee": ["Reference already used or revoked", "المرجع مستخدم أو ملغى مسبقًا"],
  "Emettre le lot": ["Issue batch", "إصدار الدفعة"],
  "Emission du lot en cours...": ["Issuing the batch...", "جارٍ إصدار الدفعة..."],
  "Attestations emises. Envoi des e-mails...": ["Attestations issued. Sending emails...", "تم إصدار الشهادات. جارٍ إرسال البريد..."],
  "Termine.": ["Done.", "تم."],
  "En attente": ["Pending", "قيد الانتظار"],
  "E-mail envoye": ["Email sent", "تم إرسال البريد"],
  "E-mail echoue": ["Email failed", "فشل إرسال البريد"],
  "Telecharger les liens (CSV)": ["Download links (CSV)", "تنزيل الروابط (CSV)"],
  "Nouveau lot": ["New batch", "دفعة جديدة"],
  "Conservez ce fichier : chaque lien contient le secret necessaire a la verification.": ["Keep this file: each link contains the secret needed for verification.", "احتفظ بهذا الملف: كل رابط يحتوي على السر اللازم للتحقق."],
  // Verification
  "Verification...": ["Verifying...", "جارٍ التحقق..."],
  "Verification impossible": ["Verification impossible", "التحقق غير ممكن"],
  "Attestation non reconnue": ["Attestation not recognized", "شهادة غير معروفة"],
  "Attestation revoquee": ["Attestation revoked", "شهادة ملغاة"],
  "Attestation authentique": ["Authentic attestation", "شهادة أصلية"],
  "Impossible de joindre le reseau Sepolia. Reessayez.": ["Unable to reach the Sepolia network. Please retry.", "تعذّر الوصول إلى شبكة Sepolia. أعد المحاولة."],
  "Le lien est invalide ou a ete modifie. Le document est peut-etre falsifie.": ["The link is invalid or has been altered. The document may be forged.", "الرابط غير صالح أو تم تعديله. قد تكون الوثيقة مزوّرة."],
  "Ces informations ne correspondent a aucune attestation enregistree.": ["This information does not match any registered attestation.", "هذه المعلومات لا تطابق أي شهادة مسجَّلة."],
  "Titulaire": ["Holder", "صاحب الشهادة"],
  "Email": ["Email", "البريد الإلكتروني"],
  "Inscription": ["Enrollment", "التسجيل"],
  "Type": ["Type", "النوع"],
  "Titre": ["Title", "العنوان"],
  "Date": ["Date", "التاريخ"],
  "Emise le": ["Issued on", "تاريخ الإصدار"],
};

let lang = "fr";
try { lang = localStorage.getItem("lang") || "fr"; } catch { /* ignore */ }

export const LANGS = { fr: "Français", en: "English", ar: "العربية" };
export const getLang = () => lang;
export const locale = () => ({ fr: "fr-FR", en: "en-GB", ar: "ar-TN-u-nu-latn" })[lang];

export function setLang(l) {
  lang = l;
  try { localStorage.setItem("lang", l); } catch { /* ignore */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
}

export function t(s) {
  if (lang === "fr") return s;
  const v = D[s];
  return v ? v[lang === "en" ? 0 : 1] : s;
}