CREATE TABLE IF NOT EXISTS season_provenance (
  season_id TEXT PRIMARY KEY REFERENCES seasons(id),
  crop_type TEXT NOT NULL,
  seed_variety TEXT NOT NULL,
  seed_origin TEXT NOT NULL,
  seed_lot_code TEXT NOT NULL,
  seed_supplier TEXT NOT NULL,
  sowing_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plot_cameras (
  id TEXT PRIMARY KEY,
  season_id TEXT NOT NULL,
  plot_id TEXT NOT NULL,
  name TEXT NOT NULL,
  stream_url TEXT NOT NULL,
  position_label TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('online','offline')),
  added_by TEXT REFERENCES accounts(id),
  added_at BIGINT NOT NULL,
  FOREIGN KEY (season_id, plot_id) REFERENCES plots(season_id, plot_id)
);
CREATE INDEX IF NOT EXISTS cameras_by_plot ON plot_cameras(season_id, plot_id);

CREATE TABLE IF NOT EXISTS partner_units (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('milling','packaging','shipping')),
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  address TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);
CREATE INDEX IF NOT EXISTS partners_by_kind ON partner_units(kind, name);

CREATE TABLE IF NOT EXISTS post_harvest_chains (
  batch_id TEXT PRIMARY KEY REFERENCES harvest_batches(batch_id),
  harvest_note TEXT NOT NULL DEFAULT '',
  milling_unit_id TEXT REFERENCES partner_units(id),
  milling_handed_at BIGINT,
  milled_weight_g BIGINT CHECK (milled_weight_g IS NULL OR milled_weight_g>0),
  milling_note TEXT NOT NULL DEFAULT '',
  packaging_unit_id TEXT REFERENCES partner_units(id),
  packaged_at BIGINT,
  pack_count INTEGER CHECK (pack_count IS NULL OR pack_count>0),
  pack_spec TEXT NOT NULL DEFAULT '',
  packaging_note TEXT NOT NULL DEFAULT '',
  shipping_unit_id TEXT REFERENCES partner_units(id),
  shipped_at BIGINT,
  tracking_code TEXT NOT NULL DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending','in_transit','delivered')),
  shipping_note TEXT NOT NULL DEFAULT ''
);

INSERT INTO season_provenance(season_id,crop_type,seed_variety,seed_origin,seed_lot_code,seed_supplier,sowing_date) VALUES
  ('2027-X','Đông Xuân','ST25','Mỹ Xuyên, Sóc Trăng','ST25-ST-2027X-01','DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng','2027-01-12'),
  ('2028-X','Đông Xuân','ST25','Mỹ Xuyên, Sóc Trăng','ST25-ST-2028X-01','DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng','2028-01-10'),
  ('2028-H','Hè Thu','ST25','Trung tâm Giống Hà Tĩnh (nguồn gốc Sóc Trăng)','ST25-HT-2028H-02','Trung tâm Giống cây trồng Hà Tĩnh','2028-05-22'),
  ('2029-X','Đông Xuân','ST25','Mỹ Xuyên, Sóc Trăng','ST25-ST-2029X-01','DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng','2029-01-15')
ON CONFLICT(season_id) DO NOTHING;

INSERT INTO plot_cameras(id,season_id,plot_id,name,stream_url,position_label,status,added_by,added_at) VALUES
  ('cam-2028x-a01-1','2028-X','A01','Camera cọc QR A01','https://luast25-vlu.web.app/stream/demo-a01','Cọc đầu bờ Bắc · Khu A','online',NULL,1740000000000),
  ('cam-2028x-ct11-1','2028-X','CT1-1','Camera thí nghiệm CT1-1','https://luast25-vlu.web.app/stream/demo-ct1-1','Cọc giữa khu thí nghiệm TN','online',NULL,1740000060000)
ON CONFLICT(id) DO NOTHING;

INSERT INTO partner_units(id,kind,name,contact,address,active) VALUES
  ('partner-mill-01','milling','Nhà máy xay xát Nông sản Đồng Tiến','0239 385 1102 · Tổ kỹ thuật xay xát','Thôn Tiến Thắng, xã Đồng Tiến, huyện Thạch Hà, Hà Tĩnh',1),
  ('partner-pack-01','packaging','Xưởng đóng gói & truy xuất ST25 Hà Tĩnh','0239 385 2208 · Tổ đóng gói Hạt gạo tôi trồng','Cụm công nghiệp Thạch Đồng, tỉnh Hà Tĩnh',1),
  ('partner-ship-01','shipping','Đội vận chuyển chuỗi lạnh Nông sản Miền Trung','1900 6825 · Điều phối giao nhận ST25','TP. Hà Tĩnh - tuyến Bắc Trung Bộ & toàn quốc',1)
ON CONFLICT(id) DO NOTHING;

INSERT INTO measurements(id,season_id,plot_id,zone,device,measured_at,metric,value,corrects,reason,corrected_by) VALUES
  ('demo-2028x-a01-airTemp','2028-X','A01','A','GW01/NODE1',1742000000000,'airTemp',29.4,NULL,NULL,NULL),
  ('demo-2028x-a01-airHumidity','2028-X','A01','A','GW01/NODE1',1742000000000,'airHumidity',76.5,NULL,NULL,NULL),
  ('demo-2028x-a01-soil','2028-X','A01','A','GW01/NODE1',1742000000000,'soil',68,NULL,NULL,NULL),
  ('demo-2028x-a01-ph','2028-X','A01','A','GW01/NODE1',1742000000000,'ph',6.52,NULL,NULL,NULL),
  ('demo-2028x-a01-waterTemp','2028-X','A01','A','GW01/NODE1',1742000000000,'waterTemp',26.8,NULL,NULL,NULL),
  ('demo-2028x-a01-lux','2028-X','A01','A','GW01/NODE1',1742000000000,'lux',42800,NULL,NULL,NULL),
  ('demo-2028x-a01-uv','2028-X','A01','A','GW01/NODE1',1742000000000,'uv',5.4,NULL,NULL,NULL),
  ('demo-2028x-a01-gas','2028-X','A01','A','GW01/NODE1',1742000000000,'gas',182,NULL,NULL,NULL),
  ('demo-2028x-a01-pm25','2028-X','A01','A','GW01/NODE1',1742000000000,'pm25',15.6,NULL,NULL,NULL),

  ('demo-2028x-a02-airTemp','2028-X','A02','A','GW01/NODE2',1742000300000,'airTemp',29.1,NULL,NULL,NULL),
  ('demo-2028x-a02-airHumidity','2028-X','A02','A','GW01/NODE2',1742000300000,'airHumidity',78.2,NULL,NULL,NULL),
  ('demo-2028x-a02-soil','2028-X','A02','A','GW01/NODE2',1742000300000,'soil',71,NULL,NULL,NULL),
  ('demo-2028x-a02-ph','2028-X','A02','A','GW01/NODE2',1742000300000,'ph',6.48,NULL,NULL,NULL),
  ('demo-2028x-a02-waterTemp','2028-X','A02','A','GW01/NODE2',1742000300000,'waterTemp',26.5,NULL,NULL,NULL),
  ('demo-2028x-a02-lux','2028-X','A02','A','GW01/NODE2',1742000300000,'lux',41200,NULL,NULL,NULL),
  ('demo-2028x-a02-uv','2028-X','A02','A','GW01/NODE2',1742000300000,'uv',5.1,NULL,NULL,NULL),
  ('demo-2028x-a02-gas','2028-X','A02','A','GW01/NODE2',1742000300000,'gas',176,NULL,NULL,NULL),
  ('demo-2028x-a02-pm25','2028-X','A02','A','GW01/NODE2',1742000300000,'pm25',14.8,NULL,NULL,NULL),

  ('demo-2028x-ct11-airTemp','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'airTemp',28.9,NULL,NULL,NULL),
  ('demo-2028x-ct11-airHumidity','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'airHumidity',79.0,NULL,NULL,NULL),
  ('demo-2028x-ct11-soil','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'soil',79,NULL,NULL,NULL),
  ('demo-2028x-ct11-ph','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'ph',6.35,NULL,NULL,NULL),
  ('demo-2028x-ct11-waterTemp','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'waterTemp',26.4,NULL,NULL,NULL),
  ('demo-2028x-ct11-lux','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'lux',40500,NULL,NULL,NULL),
  ('demo-2028x-ct11-uv','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'uv',5.0,NULL,NULL,NULL),
  ('demo-2028x-ct11-gas','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'gas',194,NULL,NULL,NULL),
  ('demo-2028x-ct11-pm25','2028-X','CT1-1','TN','GW01/NODE2',1742000600000,'pm25',16.2,NULL,NULL,NULL),

  ('demo-2028x-b01-airTemp','2028-X','B01','B','GW01/NODE3',1742000900000,'airTemp',29.8,NULL,NULL,NULL),
  ('demo-2028x-b01-airHumidity','2028-X','B01','B','GW01/NODE3',1742000900000,'airHumidity',74.8,NULL,NULL,NULL),
  ('demo-2028x-b01-soil','2028-X','B01','B','GW01/NODE3',1742000900000,'soil',64,NULL,NULL,NULL),
  ('demo-2028x-b01-ph','2028-X','B01','B','GW01/NODE3',1742000900000,'ph',6.60,NULL,NULL,NULL),
  ('demo-2028x-b01-waterTemp','2028-X','B01','B','GW01/NODE3',1742000900000,'waterTemp',27.2,NULL,NULL,NULL),
  ('demo-2028x-b01-lux','2028-X','B01','B','GW01/NODE3',1742000900000,'lux',45100,NULL,NULL,NULL),
  ('demo-2028x-b01-uv','2028-X','B01','B','GW01/NODE3',1742000900000,'uv',5.9,NULL,NULL,NULL),
  ('demo-2028x-b01-gas','2028-X','B01','B','GW01/NODE3',1742000900000,'gas',188,NULL,NULL,NULL),
  ('demo-2028x-b01-pm25','2028-X','B01','B','GW01/NODE3',1742000900000,'pm25',17.4,NULL,NULL,NULL),

  ('demo-2028x-c01-airTemp','2028-X','C01','C','GW01/NODE4',1742001200000,'airTemp',30.1,NULL,NULL,NULL),
  ('demo-2028x-c01-airHumidity','2028-X','C01','C','GW01/NODE4',1742001200000,'airHumidity',73.5,NULL,NULL,NULL),
  ('demo-2028x-c01-soil','2028-X','C01','C','GW01/NODE4',1742001200000,'soil',75,NULL,NULL,NULL),
  ('demo-2028x-c01-ph','2028-X','C01','C','GW01/NODE4',1742001200000,'ph',6.28,NULL,NULL,NULL),
  ('demo-2028x-c01-waterTemp','2028-X','C01','C','GW01/NODE4',1742001200000,'waterTemp',27.6,NULL,NULL,NULL),
  ('demo-2028x-c01-lux','2028-X','C01','C','GW01/NODE4',1742001200000,'lux',46000,NULL,NULL,NULL),
  ('demo-2028x-c01-uv','2028-X','C01','C','GW01/NODE4',1742001200000,'uv',6.1,NULL,NULL,NULL),
  ('demo-2028x-c01-gas','2028-X','C01','C','GW01/NODE4',1742001200000,'gas',212,NULL,NULL,NULL),
  ('demo-2028x-c01-pm25','2028-X','C01','C','GW01/NODE4',1742001200000,'pm25',19.5,NULL,NULL,NULL),

  ('demo-2027x-a01-airTemp','2027-X','A01','A','GW01/NODE1',1741000000000,'airTemp',28.6,NULL,NULL,NULL),
  ('demo-2027x-a01-airHumidity','2027-X','A01','A','GW01/NODE1',1741000000000,'airHumidity',77.4,NULL,NULL,NULL),
  ('demo-2027x-a01-soil','2027-X','A01','A','GW01/NODE1',1741000000000,'soil',66,NULL,NULL,NULL),
  ('demo-2027x-a01-ph','2027-X','A01','A','GW01/NODE1',1741000000000,'ph',6.55,NULL,NULL,NULL),
  ('demo-2027x-a01-waterTemp','2027-X','A01','A','GW01/NODE1',1741000000000,'waterTemp',26.3,NULL,NULL,NULL),
  ('demo-2027x-a01-lux','2027-X','A01','A','GW01/NODE1',1741000000000,'lux',39800,NULL,NULL,NULL),
  ('demo-2027x-a01-uv','2027-X','A01','A','GW01/NODE1',1741000000000,'uv',4.9,NULL,NULL,NULL),
  ('demo-2027x-a01-gas','2027-X','A01','A','GW01/NODE1',1741000000000,'gas',174,NULL,NULL,NULL),
  ('demo-2027x-a01-pm25','2027-X','A01','A','GW01/NODE1',1741000000000,'pm25',14.5,NULL,NULL,NULL)
ON CONFLICT(id) DO NOTHING;

INSERT INTO harvest_batches(batch_id,season_id,plot_id,harvested_at,weight_g) VALUES
  ('BATCH-2028X-A01-DEMO','2028-X','A01',1742500000000,185000)
ON CONFLICT(batch_id) DO NOTHING;

INSERT INTO post_harvest_chains(
  batch_id,harvest_note,
  milling_unit_id,milling_handed_at,milled_weight_g,milling_note,
  packaging_unit_id,packaged_at,pack_count,pack_spec,packaging_note,
  shipping_unit_id,shipped_at,tracking_code,delivery_status,shipping_note
) VALUES (
  'BATCH-2028X-A01-DEMO',
  'Thu hoạch riêng ô A01, cân tươi tại bờ đạt 185 kg, độ ẩm hạt 21,5%.',
  'partner-mill-01',1742586400000,118500,'Sấy tuần hoàn 42°C và xay xát riêng mẻ ô A01, tỷ lệ gạo nguyên 64%.',
  'partner-pack-01',1742672800000,23,'Túi hút chân không 5 kg · tem QR riêng ô A01','Đóng 23 túi × 5 kg và 3,5 kg lưu mẫu kiểm nghiệm chất lượng hạt.',
  'partner-ship-01',1742759200000,'ST25-HT-202805-A01','delivered','Đã bàn giao đủ 23 túi gạo ST25 theo mã ô A01.'
)
ON CONFLICT(batch_id) DO NOTHING;

INSERT INTO qr_traces(code,batch_id,published) VALUES
  ('LG-2028X-A01-DEMO','BATCH-2028X-A01-DEMO',1)
ON CONFLICT(code) DO NOTHING;

INSERT INTO schema_versions(version) VALUES(2) ON CONFLICT(version) DO NOTHING;
