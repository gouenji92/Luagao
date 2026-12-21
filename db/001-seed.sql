INSERT INTO seasons(id,label,model) VALUES
 ('2027-X','Xuân 2027 · Thí điểm','pilot'), ('2028-X','Xuân 2028','main'),
 ('2028-H','Hè Thu 2028','main'), ('2029-X','Xuân 2029','main')
ON CONFLICT(id) DO NOTHING;
INSERT INTO zones(code,label) VALUES
 ('A','Khu A · Bán suất'),('TN','Khu thí nghiệm'),('B','Khu B · Sản xuất'),('C','Khu C · Đối chứng')
ON CONFLICT(code) DO NOTHING;
WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<32),
layout(model,zone,quantity,area) AS (VALUES
 ('pilot','A',8,300), ('pilot','C',8,300), ('main','A',32,300), ('main','B',10,2900), ('main','C',1,5000))
INSERT INTO plots(season_id,plot_id,zone,area_m2)
SELECT s.id,l.zone || CASE WHEN n<10 THEN '0' ELSE '' END || CAST(n AS TEXT),l.zone,l.area
FROM seasons s JOIN layout l ON s.model=l.model CROSS JOIN seq WHERE n<=l.quantity
ON CONFLICT(season_id,plot_id) DO NOTHING;
WITH ct(t) AS (VALUES ('CT1'),('CT2'),('CT3'),('CT4')), reps(r) AS (VALUES(1),(2),(3))
INSERT INTO plots(season_id,plot_id,zone,area_m2,treatment,replication)
SELECT s.id,t || '-' || CAST(r AS TEXT),'TN',400,t,r
FROM seasons s CROSS JOIN ct CROSS JOIN reps WHERE s.model='main'
ON CONFLICT(season_id,plot_id) DO NOTHING;
INSERT INTO schema_versions(version) VALUES(1) ON CONFLICT(version) DO NOTHING;
