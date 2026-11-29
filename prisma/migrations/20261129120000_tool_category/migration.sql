-- หมวด "เครื่องมือช่าง" — WinFlow ดึงรายการเครื่องมือจากหมวดนี้ไปใช้ในระบบเบิก-ยืม
INSERT INTO "asset_categories" ("id", "code", "name", "prefix", "completion_evidence_required", "required_completion_fields")
VALUES (gen_random_uuid()::text, 'TOL', 'เครื่องมือช่าง', 'TOL', false, ARRAY[]::TEXT[])
ON CONFLICT ("code") DO NOTHING;
