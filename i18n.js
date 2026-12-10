// snaXly — traductions arabe / français (client + tableau de bord)
// t('clé', {var}) → texte ; L(objet, 'name') → name_fr en français si dispo, sinon name.
// Sur snaxly.github.io, les données viennent du serveur Cloudflare ; ailleurs, du même domaine.
const API = location.hostname.endsWith('github.io') ? 'https://snaxly.snaxly.workers.dev' : '';
const I18N = {
  ar: {
    // --- client ---
    title: 'snaXly — اطلب', langSwitch: 'FR', langSwitchAria: 'Passer en français',
    open: 'مفتوح', closed: 'مسكّر', yourOrder: 'طلبيتك', follow: 'تابع',
    heroTitle: 'جوعان؟ اطلب من سناكسلي 🔥',
    heroOpen: 'توصيل {fee} · حوالي {dm} دقيقة — أو تجي تاخذها في {pm} دقيقة. الدفع عند الاستلام.',
    heroClosed: 'المحل مسكّر دروك، تقدر تشوف المنيو وترجع من بعد.',
    viewCart: 'شوف السلة', promoTag: '🔥 عرض خاص', promoNote: 'التوصيل يتخلّص عادي حسب الحي.', promoAdd: '🛒 زيدو للسلة', promoLater: 'من بعد', promoOnly: 'برك!', pvBurger: 'تشيز برغر', pvChawarma: 'شاورما', pvFries: 'باكي فريت', pvDrink: 'بواسون 1 لتر', popular: 'الأكثر طلباً',
    itemNote: 'ملاحظة (اختياري)', itemNotePh: 'مثلاً: بلا بصل', less: 'نقص', more: 'زيد', addToCart: 'زيد للسلة',
    cart: 'السلة', emptyCart: 'السلة فارغة', delivery: '🛵 توصيل للدار', pickup: '🏃 نجي ناخذها',
    name: 'الاسم', phone: 'رقم الهاتف', address: 'العنوان (الحي، الشارع، علامة قريبة)', orderNote: 'ملاحظة للطلبية (اختياري)',
    subtotal: 'المجموع الفرعي', deliveryFee: 'التوصيل', total: 'المجموع',
    submit: 'أكّد الطلبية · الدفع عند الاستلام', shopClosed: 'المحل مسكّر حالياً', minOrder: 'أقل طلبية {min}',
    genericErr: 'صرات مشكلة', netErr: 'ما كانش اتصال، عاود جرّب', menuErr: 'ما قدرناش نجيبو المنيو، تأكد من الإنترنت.',
    back: '→ رجوع للمنيو', orderNo: 'رقم الطلبية', waShop: 'تواصل مع المحل على واتساب',
    st_new: 'وصلت للمحل', st_preparing: 'راهي تتحضّر', st_ready: 'جاهزة', st_out: 'راهي في الطريق', st_done: 'تسلّمت', st_cancelled: 'ملغية',
    doneDelivery: 'وصلتك، بالصحة!', donePickup: 'استلمتها، بالصحة!',
    cancelledMsg: 'الطلبية ملغية — اتصل بالمحل إذا عندك سؤال',
    etaDelivery: '🛵 توصيل — حوالي {m} دقيقة', etaPickup: '🏃 تجي تاخذها — حوالي {m} دقيقة',
    waToShop: 'السلام عليكم، بخصوص الطلبية رقم #{n}',
    cur: 'دج', sep: '، ',
    heroClosedHours: 'المحل مسكّر دروك — نحلّو على {t}. تقدر تشوف المنيو.',
    a_hoursAuto: 'أوقات العمل أوتوماتيك', a_openTime: 'يتحلّ على', a_closeTime: 'يتسكّر على',
    a_hoursHelp: 'كي تكون مشعولة، المحل يتحلّ ويتسكّر وحدو بتوقيت الجزائر. الزر «مفتوح» يبقى يخدم باش تسكّر يدّك.',
    a_closedNow: 'مسكّر (خارج الأوقات)',
    a_addItem: '➕ زيد منتج', a_addCat: '➕ زيد صنف', a_cat: 'الصنف', a_nameAr: 'الاسم بالعربية', a_nameFr: 'الاسم بالفرنسية (اختياري)',
    a_descAr: 'الوصف بالعربية', a_descFr: 'الوصف بالفرنسية (اختياري)', a_price: 'السعر (دج)', a_popular: 'الأكثر طلباً',
    a_emoji: 'إيموجي', a_add: 'زيد', a_added: '✔ تزاد', a_delete: 'نحّي', a_deleteConfirm: 'متأكد تنحّي «{n}» من المنيو؟',
    a_catNotEmpty: 'نحّي المنتجات اللي فيه قبل', a_formErr: 'كمّل الاسم والسعر',
    // --- tableau de bord ---
    a_title: 'snaXly — الطلبيات', a_newTitle: '({n}) طلبية جديدة! — snaXly',
    a_pin: 'رمز المحل (PIN)', a_showPin: 'بيّن الرمز', a_login: 'دخول',
    a_pinWrong: 'الرمز غالط', a_tooMany: 'محاولات بزاف، استنى 15 دقيقة', a_pinLatin: 'الرمز فيه حروف ماشي لاتينية، اكتبو بالحروف/الأرقام العادية',
    a_waking: 'السيرفر راهو يفيق، استنى شوية (حتى دقيقة)…', a_noNet: 'ما كانش اتصال بالسيرفر، شوف الأنترنت وعاود',
    a_tabOrders: 'الطلبيات', a_tabMenu: 'المنيو', a_tabSettings: 'الإعدادات', a_tabDrivers: '🛵 الليفرورات',
    received: '✅ وصلتني الطلبية', receivedQ: 'وصلتك الطلبية؟ أكّدلنا', rateTitle: '⭐ واش رايك في الماكلة؟', rateComment: 'كلمة على الماكلة (اختياري)', rateSend: 'ابعث رايك', rateThanks: 'شكراً على رايك! 🙏 يعاونّا باش نحسّنو.', ratePick: 'اختار عدد النجوم ⭐', rateBanner: '⭐ قول رايك في الماكلة',
    a_tabReviews: '⭐ الآراء', r_avg: 'المعدّل', r_count: '{n} رأي', r_none: 'ما زال حتى رأي.', r_received: '✅ أكّد الزبون بلي وصلتو',
    z_title: '📍 أحياء التوصيل', z_help: 'زيد كل حي بالسعر تاعو. الزبون يختار الحي تاعو والتوصيل يتبدّل وحدو. إذا ما زدت حتى حي، يبقى السعر الواحد اللي الفوق. طفّي حي باش ما يبانش.', z_none: 'ما زال ما زدت حتى حي — السعر واحد للكل.', z_name: 'اسم الحي (بالعربية)', z_nameFr: 'بالفرنسية (اختياري)', z_fee: 'سعر التوصيل', zone: 'الحي', pickZone: '— اختار الحي تاعك —', zoneErr: 'اختار الحي تاعك باش نحسبو التوصيل', heroOpenZones: 'توصيل من {fee} حسب الحي · حوالي {dm} دقيقة — أو تجي تاخذها في {pm} دقيقة. الدفع عند الاستلام.',
    d_searching: '🔎 نحوسو على ليفرور…', d_ringing: '🔔 يرنّ عند {n}… ({s}ث)', d_noDriver: '⚠️ ما كاين حتى ليفرور متصل', d_nobody: '⚠️ ما قبلها حتى ليفرور',
    d_assigned: '🛵 {n} قبلها', d_retry: '🔁 عاود ابعث', d_pick: '— اختار ليفرور —', d_give: 'عطيها لـ',
    d_help: 'كل ليفرور يدخل من {url} برقم تيليفونو والرمز اللي تعطيه. كي تقبل طلبية توصيل، ترنّ عند ليفرور متصل، عندو 45 ثانية، وإلا تروح للثاني.',
    d_add: '+ زيد ليفرور', d_name: 'الاسم', d_phone: 'رقم التيليفون', d_pin: 'رمز الدخول (4 حتى 8 أرقام)', d_online: 'متصل', d_offline: 'مش متصل',
    d_active: 'معاه دروك', d_today: 'اليوم', d_fees: 'حقّو', d_toShop: 'يرجّع للمحل', d_newPin: 'الرمز الجديد (4 حتى 8 أرقام):', d_setPin: '🔑 رمز جديد',
    d_forceOff: 'طفّيه', d_enabled: 'مفعّل', d_delConfirm: 'تمسح الليفرور {n}؟', d_err: 'تأكّد من الاسم، الرقم (05/06/07…) والرمز (4–8 أرقام). الرقم ما يكونش مكرّر.', d_none: 'ما زال ما زدت حتى ليفرور.', d_noPush: '🔕 الرنّة مش مفعّلة', d_test: 'جرّب الرنّة', d_qrTitle: '📲 QR تطبيق الليفرور', d_qrHelp: 'الليفرور يسكاني هذا بالكاميرا. في iPhone يتحلّ في Safari، والتطبيق يورّيلو كيفاش يحطّو في الشاشة الرئيسية باش ترنّ عندو الطلبيات.', d_testOk: 'تبعثت، لازم يرنّ تيليفونو دروك.',
    p_enableShort: '🔔 فعّل الإشعارات', p_enable: '🔔 فعّل الإشعارات في هذا التيليفون', p_test: 'جرّب الإشعار', p_off: '🔕 حبّس الإشعارات هنا',
    p_on: '🔔 الإشعارات مفعّلة في هذا التيليفون', p_onHelp: 'كي تجي طلبية جديدة يرنّ التيليفون حتى والتطبيق مسكّر. ({n} تيليفون مفعّل)', p_lastErr: '⚠️ آخر إشعار ما وصلش: ',
    p_offTitle: '🔕 الإشعارات مش مفعّلة', p_help: 'فعّلها باش يرنّ التيليفون كي تجي طلبية، حتى والتطبيق مسكّر. اضغط وقول «Autoriser».',
    p_ios: 'في iPhone: حلّ هذي الصفحة في Safari ← اضغط زر المشاركة ⬆️ ← «Sur l’écran d’accueil» ← «Ajouter». من بعد حلّ «snaXly Admin» من الأيقونة الجديدة وفعّل الإشعارات (iOS 16.4 ولا أحدث).',
    p_install: 'باش تحمّل التطبيق: في Chrome اضغط ⋮ ← «Installer l’application» (ولا «Ajouter à l’écran d’accueil»).',
    p_unsupported: 'هذا المتصفح ما يقبلش الإشعارات. استعمل Chrome في Android، ولا Safari في iPhone (من الشاشة الرئيسية).',
    p_denied: 'الإشعارات ممنوعة لهذا التطبيق. روح لـ Réglages تاع التيليفون ← Notifications ← snaXly Admin ← Autoriser، ومن بعد عاود حلّو.',
    p_noPrompt: 'ما خرجلكش السؤال؟ اضغط 🔒 جنب الرابط ← Autorisations ← Notifications ← Autoriser، وعاود اضغط.',
    p_sent: '✅ تبعث. لازم يرنّ التيليفون دروك (حتى إذا سكّرت التطبيق).', p_fail: '❌ ما نجحتش: ', p_installBtn: '📲 حمّل التطبيق',
    a_today: 'اليوم:', a_ordersWord: 'طلبية', a_live: '● مباشر', a_offline: '● مقطوع…',
    a_colNew: '🔔 جديدة', a_colPrep: '👨‍🍳 تتحضّر', a_colReady: '✅ جاهزة / في الطريق', a_doneToday: 'الطلبيات المكمّلة اليوم',
    a_stopRing: '🔕 وقّف الرنّة', a_now: 'دروك', a_ago: 'قبل {m} د',
    a_accept: '👍 قبول وتحضير', a_out: '🛵 خرجت للتوصيل', a_ready: '✅ جاهزة', a_done: '✔ تسلّمت', a_cancel: 'إلغاء',
    a_cancelConfirm: 'متأكد تلغي الطلبية؟', a_cancelled: '❌ ملغية', a_pos: '🧾 الكاس:',
    a_delivery: '🛵 توصيل', a_pickup: '🏃 يجي ياخذها', a_deliveryPlain: 'توصيل', a_pickupPlain: 'يجي ياخذها', a_noteLbl: 'ملاحظة:',
    a_newNotif: 'طلبية جديدة #{n}', a_whatsapp: 'واتساب',
    a_menuHelp: 'طفّي المنتج اللي خلاص باش ما يبانش للزبائن، وبدّل السعر ثم اخرج من الخانة.',
    a_setFee: 'سعر التوصيل (دج) — إذا ما كاش أحياء', a_setMin: 'أقل طلبية (دج)', a_setPickup: 'وقت التحضير — يجي ياخذها (دقيقة)',
    a_setDeliv: 'وقت التوصيل (دقيقة)', a_setWa: 'رقم واتساب المحل (بالصيغة الدولية، مثال 213555123456)',
    a_save: 'حفظ', a_saved: '✔ تحفظ', a_qr: '🔳 QR للزبائن (للطباعة)',
  },
  fr: {
    title: 'snaXly — Commander', langSwitch: 'عربي', langSwitchAria: 'التبديل للعربية',
    open: 'Ouvert', closed: 'Fermé', yourOrder: 'Votre commande', follow: 'Suivre',
    heroTitle: 'Une petite faim ? Commandez chez snaXly 🔥',
    heroOpen: 'Livraison {fee} · environ {dm} min — ou à emporter en {pm} min. Paiement à la réception.',
    heroClosed: 'Le magasin est fermé pour le moment. Consultez le menu et revenez plus tard.',
    viewCart: 'Voir le panier', promoTag: '🔥 Offre spéciale', promoNote: 'La livraison est payée normalement selon le quartier.', promoAdd: '🛒 Ajouter au panier', promoLater: 'Plus tard', promoOnly: 'seulement !', pvBurger: 'Cheese burger', pvChawarma: 'Chawarma', pvFries: 'Frites', pvDrink: 'Boisson 1 L', popular: 'Populaire',
    itemNote: 'Remarque (facultatif)', itemNotePh: 'Ex. : sans oignon', less: 'Moins', more: 'Plus', addToCart: 'Ajouter',
    cart: 'Panier', emptyCart: 'Votre panier est vide', delivery: '🛵 Livraison', pickup: '🏃 À emporter',
    name: 'Nom', phone: 'Téléphone', address: 'Adresse (quartier, rue, point de repère)', orderNote: 'Remarque pour la commande (facultatif)',
    subtotal: 'Sous-total', deliveryFee: 'Livraison', total: 'Total',
    submit: 'Valider la commande · Paiement à la réception', shopClosed: 'Le magasin est fermé pour le moment', minOrder: 'Commande minimum : {min}',
    genericErr: 'Une erreur est survenue', netErr: 'Pas de connexion, réessayez', menuErr: 'Impossible de charger le menu, vérifiez votre connexion.',
    back: '← Retour au menu', orderNo: 'Commande n°', waShop: 'Contacter le magasin sur WhatsApp',
    st_new: 'Reçue par le magasin', st_preparing: 'En préparation', st_ready: 'Prête', st_out: 'En route', st_done: 'Remise', st_cancelled: 'Annulée',
    doneDelivery: 'Livrée, bon appétit !', donePickup: 'Récupérée, bon appétit !',
    cancelledMsg: 'Commande annulée — contactez le magasin pour toute question',
    etaDelivery: '🛵 Livraison — environ {m} min', etaPickup: '🏃 À emporter — environ {m} min',
    waToShop: 'Bonjour, au sujet de la commande n°{n}',
    cur: 'DA', sep: ', ',
    heroClosedHours: 'Le magasin est fermé — ouverture à {t}. Vous pouvez consulter le menu.',
    a_hoursAuto: "Horaires automatiques", a_openTime: 'Ouverture', a_closeTime: 'Fermeture',
    a_hoursHelp: "Si activé, le magasin ouvre et ferme tout seul (heure d'Algérie). Le bouton « Ouvert » permet toujours de fermer à la main.",
    a_closedNow: 'Fermé (hors horaires)',
    a_addItem: '➕ Ajouter un produit', a_addCat: '➕ Ajouter une catégorie', a_cat: 'Catégorie', a_nameAr: 'Nom en arabe', a_nameFr: 'Nom en français (facultatif)',
    a_descAr: 'Description en arabe', a_descFr: 'Description en français (facultatif)', a_price: 'Prix (DA)', a_popular: 'Populaire',
    a_emoji: 'Emoji', a_add: 'Ajouter', a_added: '✔ Ajouté', a_delete: 'Supprimer', a_deleteConfirm: 'Supprimer « {n} » du menu ?',
    a_catNotEmpty: "Supprimez d'abord ses produits", a_formErr: 'Indiquez le nom et le prix',
    a_title: 'snaXly — Commandes', a_newTitle: '({n}) Nouvelle commande ! — snaXly',
    a_pin: 'Code du magasin (PIN)', a_showPin: 'Afficher le code', a_login: 'Entrer',
    a_pinWrong: 'Code incorrect', a_tooMany: "Trop d'essais, attendez 15 minutes", a_pinLatin: 'Le code contient des caractères non latins, tapez-le avec le clavier normal',
    a_waking: 'Le serveur se réveille, patientez (jusqu’à 1 minute)…', a_noNet: 'Pas de connexion au serveur, vérifiez Internet et réessayez',
    a_tabOrders: 'Commandes', a_tabMenu: 'Menu', a_tabSettings: 'Réglages', a_tabDrivers: '🛵 Livreurs',
    received: '✅ J’ai reçu ma commande', receivedQ: 'Vous avez reçu votre commande ? Confirmez-le', rateTitle: '⭐ Votre avis sur le repas ?', rateComment: 'Un mot sur le repas (facultatif)', rateSend: 'Envoyer mon avis', rateThanks: 'Merci pour votre avis ! 🙏 Il nous aide à nous améliorer.', ratePick: 'Choisissez le nombre d’étoiles ⭐', rateBanner: '⭐ Donnez votre avis',
    a_tabReviews: '⭐ Avis', r_avg: 'Moyenne', r_count: '{n} avis', r_none: 'Aucun avis pour le moment.', r_received: '✅ Le client a confirmé la réception',
    z_title: '📍 Zones de livraison', z_help: 'Ajoutez chaque quartier avec son prix. Le client choisit son quartier et la livraison se calcule toute seule. Sans zone, le prix unique ci-dessus s’applique. Désactivez une zone pour la masquer.', z_none: 'Aucune zone : prix unique pour tous.', z_name: 'Nom du quartier (arabe)', z_nameFr: 'En français (facultatif)', z_fee: 'Prix de livraison', zone: 'Quartier', pickZone: '— choisissez votre quartier —', zoneErr: 'Choisissez votre quartier pour calculer la livraison', heroOpenZones: 'Livraison dès {fee} selon le quartier · environ {dm} min — ou à emporter en {pm} min. Paiement à la réception.',
    d_searching: '🔎 Recherche d’un livreur…', d_ringing: '🔔 Sonne chez {n}… ({s}s)', d_noDriver: '⚠️ Aucun livreur en ligne', d_nobody: '⚠️ Aucun livreur n’a accepté',
    d_assigned: '🛵 Acceptée par {n}', d_retry: '🔁 Relancer', d_pick: '— choisir un livreur —', d_give: 'Donner à',
    d_help: 'Chaque livreur se connecte sur {url} avec son numéro et le code que vous lui donnez. Une livraison acceptée sonne chez un livreur en ligne : 45 s pour accepter, sinon elle passe au suivant.',
    d_add: '+ Ajouter un livreur', d_name: 'Nom', d_phone: 'Téléphone', d_pin: 'Code de connexion (4 à 8 chiffres)', d_online: 'En ligne', d_offline: 'Hors ligne',
    d_active: 'En cours', d_today: 'Aujourd’hui', d_fees: 'Sa part', d_toShop: 'À rendre', d_newPin: 'Nouveau code (4 à 8 chiffres) :', d_setPin: '🔑 Nouveau code',
    d_forceOff: 'Mettre hors ligne', d_enabled: 'Actif', d_delConfirm: 'Supprimer le livreur {n} ?', d_err: 'Vérifiez le nom, le numéro (05/06/07…) et le code (4–8 chiffres). Le numéro doit être unique.', d_none: 'Aucun livreur pour le moment.', d_noPush: '🔕 Sonnerie non activée', d_test: 'Tester la sonnerie', d_qrTitle: '📲 QR de l’appli livreur', d_qrHelp: 'Le livreur le scanne avec l’appareil photo. Sur iPhone, il s’ouvre dans Safari et l’appli lui montre comment l’ajouter à l’écran d’accueil pour recevoir la sonnerie.', d_testOk: 'Envoyée, son téléphone doit sonner maintenant.',
    p_enableShort: '🔔 Activer les notifications', p_enable: '🔔 Activer les notifications sur ce téléphone', p_test: 'Tester', p_off: '🔕 Désactiver ici',
    p_on: '🔔 Notifications activées sur ce téléphone', p_onHelp: 'Chaque nouvelle commande fait sonner le téléphone, même appli fermée. ({n} téléphone(s) activé(s))', p_lastErr: '⚠️ Dernière notification non reçue : ',
    p_offTitle: '🔕 Notifications désactivées', p_help: 'Activez-les pour que le téléphone sonne à chaque commande, même appli fermée. Appuyez puis « Autoriser ».',
    p_ios: 'Sur iPhone : ouvrez cette page dans Safari ← bouton Partager ⬆️ ← « Sur l’écran d’accueil » ← « Ajouter ». Ouvrez ensuite « snaXly Admin » depuis la nouvelle icône et activez les notifications (iOS 16.4 ou plus).',
    p_install: 'Pour installer l’appli : dans Chrome, ⋮ ← « Installer l’application » (ou « Ajouter à l’écran d’accueil »).',
    p_unsupported: 'Ce navigateur ne gère pas les notifications. Utilisez Chrome sur Android, ou Safari sur iPhone (depuis l’écran d’accueil).',
    p_denied: 'Les notifications sont bloquées. Réglages du téléphone ← Notifications ← snaXly Admin ← Autoriser, puis rouvrez l’appli.',
    p_noPrompt: 'Pas de question affichée ? Touchez 🔒 à côté de l’adresse ← Autorisations ← Notifications ← Autoriser, puis réessayez.',
    p_sent: '✅ Envoyée. Le téléphone doit sonner maintenant (même appli fermée).', p_fail: '❌ Échec : ', p_installBtn: '📲 Installer l’appli',
    a_today: "Aujourd'hui :", a_ordersWord: 'commandes', a_live: '● En direct', a_offline: '● Coupé…',
    a_colNew: '🔔 Nouvelles', a_colPrep: '👨‍🍳 En préparation', a_colReady: '✅ Prêtes / en route', a_doneToday: "Commandes terminées aujourd'hui",
    a_stopRing: '🔕 Arrêter la sonnerie', a_now: "à l'instant", a_ago: 'il y a {m} min',
    a_accept: '👍 Accepter', a_out: '🛵 Partie en livraison', a_ready: '✅ Prête', a_done: '✔ Remise', a_cancel: 'Annuler',
    a_cancelConfirm: 'Annuler cette commande ?', a_cancelled: '❌ Annulée', a_pos: '🧾 Caisse :',
    a_delivery: '🛵 Livraison', a_pickup: '🏃 À emporter', a_deliveryPlain: 'Livraison', a_pickupPlain: 'À emporter', a_noteLbl: 'Remarque :',
    a_newNotif: 'Nouvelle commande #{n}', a_whatsapp: 'WhatsApp',
    a_menuHelp: 'Désactivez un produit épuisé pour le masquer aux clients ; modifiez un prix puis quittez le champ.',
    a_setFee: 'Frais de livraison (DA)', a_setMin: 'Commande minimum (DA)', a_setPickup: 'Temps de préparation — à emporter (min)',
    a_setDeliv: 'Temps de livraison (min)', a_setWa: 'WhatsApp du magasin (format international, ex. 213555123456)',
    a_save: 'Enregistrer', a_saved: '✔ Enregistré', a_qr: '🔳 QR pour les clients (à imprimer)',
  },
};

// Message WhatsApp du magasin vers le client : dans la langue choisie par le CLIENT à la commande
const WA_TO_CUSTOMER = {
  ar: 'السلام عليكم {name}، معاك snaXly بخصوص طلبيتك #{n}',
  fr: 'Bonjour {name}, ici snaXly au sujet de votre commande n°{n}',
};

let LANG = (() => {
  try { const s = localStorage.getItem('snaxly-lang'); if (s === 'ar' || s === 'fr') return s; } catch {}
  return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'ar';
})();

function t(key, vars = {}) {
  const s = I18N[LANG][key] ?? I18N.ar[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
function L(obj, field) { return (LANG === 'fr' && obj?.[field + '_fr']) || obj?.[field] || ''; }
const money = (n) => `${Number(n).toLocaleString('fr-DZ')} ${t('cur')}`;

// Applique les traductions aux éléments marqués data-i18n / data-i18n-ph / data-i18n-aria
function applyI18n(root = document) {
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-lang-switch]').forEach((el) => {
    el.textContent = t('langSwitch'); el.setAttribute('aria-label', t('langSwitchAria'));
    el.lang = LANG === 'ar' ? 'fr' : 'ar';
  });
}
function setLang(lang) {
  LANG = lang === 'fr' ? 'fr' : 'ar';
  try { localStorage.setItem('snaxly-lang', LANG); } catch {}
  applyI18n();
  window.dispatchEvent(new Event('langchange'));
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-lang-switch]')) setLang(LANG === 'ar' ? 'fr' : 'ar');
});
applyI18n();
