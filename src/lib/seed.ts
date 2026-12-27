import type { DatabaseSync } from "node:sqlite";
import { hashPin } from "./db";

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function seedIfEmpty(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM companies").get() as { cnt: number };
  if (row && row.cnt > 0) return;

  const insertCompany = db.prepare(
    "INSERT INTO companies (id, name, slug, industry, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  const insertRole = db.prepare(
    "INSERT INTO roles (id, company_id, name_az, name_ru, target_autonomy_days) VALUES (?, ?, ?, ?, ?)"
  );
  const insertUser = db.prepare(
    `INSERT INTO users (id, company_id, full_name, phone, pin_hash, system_role, job_role_id, status, started_at, departed_at, autonomy_achieved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertLesson = db.prepare(
    `INSERT INTO lessons (
      id, company_id, job_role_id, onboarding_phase, title, description,
      author_user_id, author_name_snapshot, video_path, video_deleted, video_deleted_at, video_deleted_reason,
      duration_seconds, consent_given, consent_person_name, consent_given_at,
      status, ai_provider, transcript, pass_score, approved_by_user_id, approved_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertStep = db.prepare(
    `INSERT INTO lesson_steps (
      id, company_id, lesson_id, step_order, timestamp_label, title, instruction,
      is_unclear, unclear_note, is_safety_hygiene, safety_confirmed, safety_confirmed_by, safety_confirmed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertQuiz = db.prepare(
    `INSERT INTO quiz_questions (id, company_id, lesson_id, question_order, question, options_json, correct_index, is_safety_related)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertProgress = db.prepare(
    `INSERT INTO employee_progress (
      id, company_id, user_id, lesson_id, video_watched, quiz_attempts, best_score,
      quiz_passed, quiz_passed_at, practical_confirmed, practical_confirmed_by, practical_confirmed_at, practical_note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // =========================================================
  // COMPANY 1: OCAQ RESTORANLAR ŞƏBƏKƏSİ
  // =========================================================
  insertCompany.run("comp_ocaq", "Ocaq Restoranlar Şəbəkəsi", "ocaq", "restaurant", daysAgo(120));

  insertRole.run("role_barista", "comp_ocaq", "Barista", "Бариста", 14);
  insertRole.run("role_waiter", "comp_ocaq", "Ofisiant", "Официант", 12);
  insertRole.run("role_kitchen", "comp_ocaq", "Aşpaz köməkçisi", "Помощник повара", 18);

  // Users in Ocaq
  insertUser.run("u_ocaq_admin", "comp_ocaq", "Rəşad Məmmədov", "+994501000001", hashPin("1111"), "ADMIN", null, "ACTIVE", daysAgo(120), null, null);
  insertUser.run("u_ocaq_trainer", "comp_ocaq", "Günel Əliyeva", "+994501000002", hashPin("2222"), "TRAINER", "role_barista", "ACTIVE", daysAgo(110), null, null);
  insertUser.run("u_ocaq_ex_trainer", "comp_ocaq", "Elvin Həsənov", "+994501000003", hashPin("2222"), "TRAINER", "role_kitchen", "DEPARTED", daysAgo(105), daysAgo(18), null);

  insertUser.run("u_ocaq_emp1", "comp_ocaq", "Aysel Kərimova", "+994501000004", hashPin("1234"), "EMPLOYEE", "role_barista", "ACTIVE", daysAgo(11), null, null);
  insertUser.run("u_ocaq_emp2", "comp_ocaq", "Tural Quliyev", "+994501000005", hashPin("1234"), "EMPLOYEE", "role_waiter", "ACTIVE", daysAgo(24), null, daysAgo(12));
  insertUser.run("u_ocaq_emp3", "comp_ocaq", "Nərmin Babayeva", "+994501000006", hashPin("1234"), "EMPLOYEE", "role_kitchen", "ACTIVE", daysAgo(48), null, daysAgo(32));
  insertUser.run("u_ocaq_emp4", "comp_ocaq", "Kamran Rzayev", "+994501000007", hashPin("1234"), "EMPLOYEE", "role_waiter", "DEPARTED", daysAgo(65), daysAgo(22), null);

  // LESSON 1: Barista - Espresso machine (PUBLISHED)
  insertLesson.run(
    "les_espresso", "comp_ocaq", "role_barista", 30,
    "Espresso aparatının səhər açılışı və təzyiq yoxlaması",
    "Səhər növbəsində espresso aparatının işə salınması, qrup başlığının yuyulması və ilk ekstraksiyanın tənzimlənməsi.",
    "u_ocaq_trainer", "Günel Əliyeva", null, 0, null, null,
    115, 1, "Günel Əliyeva", daysAgo(40),
    "PUBLISHED", "gemini-2.5-flash",
    "Salam, səhər növbəsinə gələndə ilk olaraq əsas su kranının açıq olduğunu yoxlayırıq. Sonra aparatı yandırırıq və manometrdə təzyiqin 9 bar, temperaturun 93 dərəcə olmasını gözləyirik. Buxar çubuğunu 3 saniyə boş buraxırıq ki, içindəki su çıxsın. Qrup başlığını isti su ilə yuyub portafiltri isidirik. 18 qram qəhvə çəkib 25-28 saniyədə 36 ml espresso alırıq.",
    80, "u_ocaq_trainer", daysAgo(39), daysAgo(40), daysAgo(39)
  );
  insertStep.run("st_esp_1", "comp_ocaq", "les_espresso", 1, "00:08", "Su xətti və elektrik yoxlaması", "Aparatı yandırmazdan əvvəl su filtrinin kranının açıq olduğunu və elektrik kabelinin quru olduğunu yoxlayın.", 0, null, 1, 1, "u_ocaq_trainer", daysAgo(39));
  insertStep.run("st_esp_2", "comp_ocaq", "les_espresso", 2, "00:26", "Təzyiq və temperatur həddi", "Aparat 15 dəqiqə qızdıqdan sonra manometrdə 9 bar təzyiq və 93°C temperatur göstəricisini təsdiqləyin.", 0, null, 0, 0, null, null);
  insertStep.run("st_esp_3", "comp_ocaq", "les_espresso", 3, "00:52", "Buxar çubuğunun boşaldılması", "Buxar çubuğunu dənəvər qaba yönəldib 3 saniyə açın; əlinizi buxar çıxışından uzaq tutun.", 0, null, 1, 1, "u_ocaq_trainer", daysAgo(39));
  insertStep.run("st_esp_4", "comp_ocaq", "les_espresso", 4, "01:24", "Sınaq ekstraksiyası", "18 qram üyüdülmüş qəhvəni bərabər sıxın; 25–28 saniyə ərzində 36 ml balanslı espresso alınmalıdır.", 0, null, 0, 0, null, null);

  insertQuiz.run("qz_esp_1", "comp_ocaq", "les_espresso", 1, "Espresso aparatını yandırmazdan əvvəl ilk nə yoxlanmalıdır?", JSON.stringify(["Qəhvə dənələrinin markası", "Su kranının açıq olması və kabelin quruluğu", "Kassanın balansı", "Südün yağı"]), 1, 1);
  insertQuiz.run("qz_esp_2", "comp_ocaq", "les_espresso", 2, "Standart 18 qram qəhvə üçün ekstraksiya müddəti nə qədər olmalıdır?", JSON.stringify(["10–12 saniyə", "25–28 saniyə", "45–50 saniyə", "5 saniyə"]), 1, 0);
  insertQuiz.run("qz_esp_3", "comp_ocaq", "les_espresso", 3, "Buxar çubuğunu açarkən hansı təhlükəsizlik qaydası tətbiq olunur?", JSON.stringify(["Əli çubuğun ucunda saxlamaq", "Buxar çıxışını kənara yönəldib əli uzaq tutmaq", "Səhər heç açmamaq", "Soyuq su tökmək"]), 1, 1);

  // LESSON 2: Barista - Milk steaming (PUBLISHED)
  insertLesson.run(
    "les_milk", "comp_ocaq", "role_barista", 30,
    "Süd köpürtmə və buxar çubuğunun gigiyena qaydaları",
    "Cappuccino və latte üçün südün düzgün temperaturda köpürdülməsi və bakteriya riskinin qarşısının alınması.",
    "u_ocaq_trainer", "Günel Əliyeva", null, 0, null, null,
    95, 1, "Günel Əliyeva", daysAgo(35),
    "PUBLISHED", "gemini-2.5-flash",
    "Südü soyuducudan 4 dərəcədə çıxarırıq. Buxar çubuğunu südə salmazdan əvvəl qısa üfürürük. Südü 60-65 dərəcədən yuxarı qızdırmaq olmaz, yoxsa yanır. Hər sifarişdən sonra buxar çubuğunu yalnız onun üçün ayrılmış mavi dezinfeksiya dəsmalı ilə silirik və yenidən üfürürük.",
    80, "u_ocaq_trainer", daysAgo(34), daysAgo(35), daysAgo(34)
  );
  insertStep.run("st_mlk_1", "comp_ocaq", "les_milk", 1, "00:10", "Soyuq süd seçimi", "Yalnız soyuducuda (+4°C) saxlanılmış, son istifadə tarixi yoxlanılmış süddən istifadə edin.", 0, null, 1, 1, "u_ocaq_trainer", daysAgo(34));
  insertStep.run("st_mlk_2", "comp_ocaq", "les_milk", 2, "00:38", "Temperatur nəzarəti", "Südü 60–65°C-ə qədər qızdırın; 70°C-dən yuxarı qızdırmayın.", 0, null, 0, 0, null, null);
  insertStep.run("st_mlk_3", "comp_ocaq", "les_milk", 3, "01:05", "Dərhal silmə və dezinfeksiya", "Hər istifadədən dərhal sonra buxar çubuğunu ayrıca mavi təmiz dəsmalla silin və 2 saniyə boş buxar verin.", 0, null, 1, 1, "u_ocaq_trainer", daysAgo(34));

  insertQuiz.run("qz_mlk_1", "comp_ocaq", "les_milk", 1, "Süd köpürtmə üçün ideal temperatur aralığı hansıdır?", JSON.stringify(["30–35°C", "60–65°C", "85–90°C", "100°C"]), 1, 0);
  insertQuiz.run("qz_mlk_2", "comp_ocaq", "les_milk", 2, "Buxar çubuğu hansı dəsmalla silinməlidir?", JSON.stringify(["Masa silinən ümumi dəsmalla", "Yalnız buxar çubuğu üçün ayrılmış mavi təmiz dəsmalla", "Kağız salfetlə həftədə bir dəfə", "Silməyə ehtiyac yoxdur"]), 1, 1);

  // LESSON 3: Waiter - Table service (PUBLISHED)
  insertLesson.run(
    "les_service", "comp_ocaq", "role_waiter", 30,
    "Qonaq qarşılama, sifariş qəbulu və allergen sorğusu",
    "Qonağın 30 saniyə ərzində qarşılanması, menyu təqdimatı və qida allergiyası barədə məcburi sual.",
    "u_ocaq_trainer", "Günel Əliyeva", null, 0, null, null,
    85, 1, "Günel Əliyeva", daysAgo(30),
    "PUBLISHED", "gemini-2.5-flash",
    "Qonaq masaya əyləşdikdən ən gec 30 saniyə sonra gülərüzlə yaxınlaşırıq. Menyunu açıq vəziyyətdə sağ tərəfdən təqdim edirik. Sifarişi yazarkən mütləq qida allergiyası olub-olmadığını soruşuruq və POS sistemində qeyd edirik.",
    80, "u_ocaq_admin", daysAgo(29), daysAgo(30), daysAgo(29)
  );
  insertStep.run("st_srv_1", "comp_ocaq", "les_service", 1, "00:05", "30 saniyə qaydası", "Qonaq əyləşdikdən maksimum 30 saniyə ərzində salamlayın və menyunu sağ tərəfdən təqdim edin.", 0, null, 0, 0, null, null);
  insertStep.run("st_srv_2", "comp_ocaq", "les_service", 2, "00:42", "Allergen sorğusu (Məcburi)", "Sifarişi təsdiqləməzdən əvvəl qonaqdan fındıq, süd, qlüten və ya digər qida allergiyası olub-olmadığını soruşub mətbəx çekində qeyd edin.", 0, null, 1, 1, "u_ocaq_admin", daysAgo(29));

  insertQuiz.run("qz_srv_1", "comp_ocaq", "les_service", 1, "Qonaq masaya əyləşdikdən neçə saniyə ərzində qarşılanmalıdır?", JSON.stringify(["5 dəqiqə", "30 saniyə", "2 dəqiqə", "Qonaq çağıranda"]), 1, 0);
  insertQuiz.run("qz_srv_2", "comp_ocaq", "les_service", 2, "Qonaq qida allergiyası bildirdikdə nə etməlisiniz?", JSON.stringify(["Yadda saxlayıb aşpaza şifahi demək", "POS sistemində allergen qeydi əlavə edib mətbəxə ötürmək", "Önəmli deyil", "Başqa ofisianta ötürmək"]), 1, 1);

  // LESSON 4: Kitchen - Hygiene & Cross Contamination (PUBLISHED, AUTHOR DEPARTED! Proves Knowledge Retention!)
  insertLesson.run(
    "les_hygiene", "comp_ocaq", "role_kitchen", 30,
    "Rəngli doğrama taxtaları və çarpaz çirklənmənin qarşısı",
    "Çiy ət, toyuq, tərəvəz və hazır məhsullar üçün rəng kodları və soyuducu rəf düzülüşü.",
    "u_ocaq_ex_trainer", "Elvin Həsənov", null, 1, daysAgo(15), "Müəllif işdən ayrılarkən öz görüntüsünün silinməsini istədi",
    120, 1, "Elvin Həsənov", daysAgo(80),
    "PUBLISHED", "gemini-2.5-flash",
    "Mətbəxdə hər məhsulun öz rəng taxtası var: qırmızı çiy ət, sarı çiy toyuq, yaşıl tərəvəz, ağ isə çörək və süd məhsulları üçündür. Soyuducuda hazır yeməklər həmişə yuxarı rəfdə, çiy ət və toyuq isə ən aşağı rəfdə qapalı qabda saxlanılır ki, damcı düşməsin.",
    80, "u_ocaq_admin", daysAgo(79), daysAgo(80), daysAgo(15)
  );
  insertStep.run("st_hyg_1", "comp_ocaq", "les_hygiene", 1, "00:12", "Doğrama taxtası rəng kodları", "Qırmızı = çiy ət, Sarı = çiy toyuq, Yaşıl = tərəvəz/meyvə, Ağ = çörək və pendir. Taxtaları heç vaxt qarışdırmayın.", 0, null, 1, 1, "u_ocaq_admin", daysAgo(79));
  insertStep.run("st_hyg_2", "comp_ocaq", "les_hygiene", 2, "00:54", "Soyuducu rəf düzülüşü", "Hazır yeməklər yuxarı rəfdə, çiy ət və toyuq isə qapalı qabda ən aşağı rəfdə saxlanmalıdır (+0°C – +4°C).", 0, null, 1, 1, "u_ocaq_admin", daysAgo(79));

  insertQuiz.run("qz_hyg_1", "comp_ocaq", "les_hygiene", 1, "Çiy toyuq doğramaq üçün hansı rəngli taxtadan istifadə olunur?", JSON.stringify(["Yaşıl", "Sarı", "Ağ", "Mavi"]), 1, 1);
  insertQuiz.run("qz_hyg_2", "comp_ocaq", "les_hygiene", 2, "Soyuducuda çiy ət hansı rəfdə saxlanmalıdır?", JSON.stringify(["Ən yuxarı rəfdə", "Hazır salatın yanında", "Ən aşağı rəfdə qapalı qabda", "Qapı hissəsində"]), 2, 1);

  // LESSON 5: Waiter - Day 60 (PUBLISHED)
  insertLesson.run(
    "les_conflict", "comp_ocaq", "role_waiter", 60,
    "Gecikən sifariş və narazı qonaqla kommunikasiya",
    "Sifariş gecikdikdə qonağa vaxtında məlumat vermə və rəhbəri cəlb etmə proseduru.",
    "u_ocaq_admin", "Rəşad Məmmədov", null, 0, null, null,
    100, 1, "Rəşad Məmmədov", daysAgo(25),
    "PUBLISHED", "gemini-2.5-flash",
    "Sifariş 15 dəqiqədən çox gecikirsə, qonaq soruşmazdan əvvəl özümüz yaxınlaşıb üzr istəyirik və dəqiq vaxtı deyirik. Mübahisə etmirik, ehtiyac olarsa növbə rəhbərini dəvət edirik.",
    80, "u_ocaq_admin", daysAgo(24), daysAgo(25), daysAgo(24)
  );
  insertStep.run("st_cnf_1", "comp_ocaq", "les_conflict", 1, "00:15", "Proaktiv məlumatlandırma", "Sifariş 15 dəqiqəni keçdikdə mətbəxdən dəqiq vaxt öyrənib qonağa əvvəlcədən məlumat verin.", 0, null, 0, 0, null, null);
  insertStep.run("st_cnf_2", "comp_ocaq", "les_conflict", 2, "00:50", "Eskalasiya qaydası", "Qonaq narazı qaldıqda mübahisə etməyin; sakit şəkildə növbə menecerini masaya dəvət edin.", 0, null, 0, 0, null, null);

  insertQuiz.run("qz_cnf_1", "comp_ocaq", "les_conflict", 1, "Sifariş 15 dəqiqədən çox gecikdikdə nə etmək lazımdır?", JSON.stringify(["Qonaq soruşana qədər gözləmək", "Mətbəxdən vaxtı dəqiqləşdirib qonağa əvvəlcədən məlumat vermək", "Masanı dəyişmək", "Hesabı erkən gətirmək"]), 1, 0);

  // LESSON 6: Kitchen - Day 60 (AI_PROCESSED — WAITING FOR TRAINER REVIEW & SAFETY SIGN-OFF!)
  insertLesson.run(
    "les_fryer", "comp_ocaq", "role_kitchen", 60,
    "Fritür yağının yoxlanması və təhlükəsiz dəyişdirilməsi",
    "Mətbəxdə səs-küylü mühitdə çəkilmiş video — AI təlimat hazırlayıb, təlimçi yoxlaması gözləyir.",
    "u_ocaq_trainer", "Günel Əliyeva", null, 0, null, null,
    130, 1, "Günel Əliyeva", daysAgo(1),
    "AI_PROCESSED", "gemini-2.5-flash",
    "Fritür yağını dəyişməzdən əvvəl cihazı tam söndürün və yağın 50 dərəcədən aşağı soyumasını gözləyin... [aspirator səsi — təxminən 00:44-də kimyəvi yuyucu dozasının adı aydın eşidilmir] ...sonra istiliyədavamlı əlcək geyinib yağı metal bidona boşaldın.",
    80, null, null, daysAgo(1), daysAgo(1)
  );
  insertStep.run("st_fry_1", "comp_ocaq", "les_fryer", 1, "00:10", "Cihazı söndürmə və soyutma", "Fritürü elektrikdən ayırın və yağın temperaturu 50°C-dən aşağı düşənə qədər qətiyyən boşaltmayın.", 0, null, 1, 0, null, null);
  insertStep.run("st_fry_2", "comp_ocaq", "les_fryer", 2, "00:44", "Qazanı yuma məhlulu [AYDIN DEYİL]", "AI səs-küy (aspirator) səbəbindən yuyucu vasitənin adını və nisbətini dəqiq eşidə bilmədi. Uydurma edilmədi — təlimçi dəqiq məhlul adını yazmalıdır.", 1, "00:44 hissəsində aspirator səsi yüksəkdir; yuyucu maddənin adını dəqiqləşdirin.", 1, 0, null, null);
  insertStep.run("st_fry_3", "comp_ocaq", "les_fryer", 3, "01:28", "Qoruyucu əlcək və metal qab", "İstiliyədavamlı əlcək geyinin və işlənmiş yağı yalnız qapaqlı metal bidona boşaldın (kanalizasiyaya tökməyin).", 0, null, 1, 0, null, null);

  insertQuiz.run("qz_fry_1", "comp_ocaq", "les_fryer", 1, "Fritür yağı neçə dərəcədən aşağı soyuduqdan sonra boşaldıla bilər?", JSON.stringify(["150°C", "100°C", "50°C-dən aşağı", "Dərhal isti halda"]), 2, 1);
  insertQuiz.run("qz_fry_2", "comp_ocaq", "les_fryer", 2, "İşlənmiş fritür yağı hara boşaldılmalıdır?", JSON.stringify(["Mətbəx çanağına", "Qapaqlı metal utilizasiya bidonuna", "Plastik torbaya", "Adi zibil qutusuna"]), 1, 1);

  // Employee Progress in Ocaq
  // Aysel (Barista, Day 11): completed Espresso (certified), Milk not yet started (so user can test taking it!)
  insertProgress.run("pr_1", "comp_ocaq", "u_ocaq_emp1", "les_espresso", 1, 1, 100, 1, daysAgo(6), 1, "u_ocaq_trainer", daysAgo(5), "Təzyiq və buxar çubuğunu tam düzgün icra etdi", daysAgo(5));

  // Tural (Waiter, Day 24): Service certified, Conflict passed theory (waiting practical!)
  insertProgress.run("pr_2", "comp_ocaq", "u_ocaq_emp2", "les_service", 1, 1, 100, 1, daysAgo(15), 1, "u_ocaq_admin", daysAgo(12), "Allergen sualını bütün masalarda tətbiq edir", daysAgo(12));
  insertProgress.run("pr_3", "comp_ocaq", "u_ocaq_emp2", "les_conflict", 1, 2, 100, 1, daysAgo(3), 0, null, null, null, daysAgo(3));

  // Nərmin (Kitchen, Day 48): Hygiene certified
  insertProgress.run("pr_4", "comp_ocaq", "u_ocaq_emp3", "les_hygiene", 1, 1, 100, 1, daysAgo(35), 1, "u_ocaq_admin", daysAgo(32), "Soyuducu düzülüşü və rəng kodları əladır", daysAgo(32));

  // =========================================================
  // COMPANY 2: XƏZƏR KAFE & BİSTRO (Multi-tenant isolation demo)
  // =========================================================
  insertCompany.run("comp_xezer", "Xəzər Kafe & Bistro", "xezer", "cafe", daysAgo(45));
  insertRole.run("role_xezer_cashier", "comp_xezer", "Kassir-Barista", "Кассир-Бариста", 10);

  insertUser.run("u_xezer_admin", "comp_xezer", "Leyla Hüseynova", "+994552000001", hashPin("1111"), "ADMIN", null, "ACTIVE", daysAgo(45), null, null);
  insertUser.run("u_xezer_emp1", "comp_xezer", "Murad Əhmədov", "+994552000002", hashPin("1234"), "EMPLOYEE", "role_xezer_cashier", "ACTIVE", daysAgo(7), null, null);

  insertLesson.run(
    "les_xezer_z", "comp_xezer", "role_xezer_cashier", 30,
    "Kassada gün sonu Z-hesabatı və terminal bağlanışı",
    "Xəzər Kafe kassasında gün sonu nağd və POS terminal yoxlaması.",
    "u_xezer_admin", "Leyla Hüseynova", null, 0, null, null,
    75, 1, "Leyla Hüseynova", daysAgo(20),
    "PUBLISHED", "gemini-2.5-flash",
    "Saat 23:00-da POS terminalda gün sonu bağlanışı düyməsini basırıq, sonra kassa aparatından Z-hesabat çıxarıb nağd məbləğlə tutuşdururuq.",
    80, "u_xezer_admin", daysAgo(19), daysAgo(20), daysAgo(19)
  );
  insertStep.run("st_xz_1", "comp_xezer", "les_xezer_z", 1, "00:10", "POS terminal bağlanışı", "Bank terminalında 'Gün sonu / Bağlanış' əməliyyatını icra edib çeki saxlayın.", 0, null, 0, 0, null, null);
  insertStep.run("st_xz_2", "comp_xezer", "les_xezer_z", 2, "00:40", "Z-hesabat və nağd yoxlama", "Kassa aparatından Z-hesabat çıxarın, nağd pulu sayıb seyfə yerləşdirin.", 0, null, 1, 1, "u_xezer_admin", daysAgo(19));

  insertQuiz.run("qz_xz_1", "comp_xezer", "les_xezer_z", 1, "Gün sonunda ilk olaraq hansı əməliyyat aparılır?", JSON.stringify(["Kassanı söndürmək", "POS terminalda gün sonu bağlanışı etmək", "Qapını bağlamaq", "Menyunu dəyişmək"]), 1, 0);
}
