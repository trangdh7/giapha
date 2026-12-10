import { Person } from '../models/person';
import { Relationship } from '../models/relationship';
import { StorageService } from '../services/storage.service';

export function generateSampleData(storage: StorageService) {
  const persons: Person[] = [
    // Đời 1 - Ông Bà
    { id: storage.generateId(), ten: 'Nguyễn Văn Đức', ngaySinh: '1940-03-15', ngayMat: '2015-08-22', gioiTinh: 'nam', doi: 1, queQuan: 'Thăng Long, Hà Nội' },
    { id: storage.generateId(), ten: 'Trần Thị Hòa', ngaySinh: '1945-07-20', ngayMat: '2020-01-10', gioiTinh: 'nu', doi: 1, queQuan: 'Nam Định' },
    // Đời 2 - Cha Mẹ
    { id: storage.generateId(), ten: 'Nguyễn Văn Minh', ngaySinh: '1968-05-10', gioiTinh: 'nam', doi: 2, queQuan: 'Hà Nội', ghiChu: 'Kỹ sư cầu đường' },
    { id: storage.generateId(), ten: 'Lê Thị Lan', ngaySinh: '1972-11-25', gioiTinh: 'nu', doi: 2, queQuan: 'Hải Phòng', ghiChu: 'Giáo viên' },
    // Đời 3 - 3 anh chị em
    { id: storage.generateId(), ten: 'Nguyễn Thu Trang', ngaySinh: '1995-02-14', gioiTinh: 'nu', doi: 3, ghiChu: 'Bác sĩ nhi' },
    { id: storage.generateId(), ten: 'Nguyễn Hoàng Long', ngaySinh: '1997-08-09', gioiTinh: 'nam', doi: 3, ghiChu: 'Lập trình viên' },
    { id: storage.generateId(), ten: 'Nguyễn Bảo Châu', ngaySinh: '2000-12-01', gioiTinh: 'nu', doi: 3, ghiChu: 'Sinh viên Y khoa' },
    // Đời 4 - 3 cháu
    { id: storage.generateId(), ten: 'Trần Minh Anh', ngaySinh: '2020-04-05', gioiTinh: 'nu', doi: 4, ghiChu: 'Con gái chị Trang' },
    { id: storage.generateId(), ten: 'Nguyễn Minh Khôi', ngaySinh: '2022-09-18', gioiTinh: 'nam', doi: 4, ghiChu: 'Con trai anh Long' },
    { id: storage.generateId(), ten: 'Nguyễn Minh Phúc', ngaySinh: '2024-06-30', gioiTinh: 'nam', doi: 4, ghiChu: 'Con trai chị Châu' },
  ];

  const [ong, ba, cha, me, trang, long, chau, minhAnh, khoi, phuc] = persons;

  const relationships: Relationship[] = [
    // Vợ chồng đời 1
    { id: storage.generateId(), personA: ong.id, personB: ba.id, loai: 'voChong' },
    // Vợ chồng đời 2
    { id: storage.generateId(), personA: cha.id, personB: me.id, loai: 'voChong' },
    // Cha con (ông -> cha)
    { id: storage.generateId(), personA: ong.id, personB: cha.id, loai: 'chaCon' },
    // Mẹ con (bà -> cha)
    { id: storage.generateId(), personA: ba.id, personB: cha.id, loai: 'meCon' },
    // Cha con (cha -> 3 con)
    { id: storage.generateId(), personA: cha.id, personB: trang.id, loai: 'chaCon' },
    { id: storage.generateId(), personA: cha.id, personB: long.id, loai: 'chaCon' },
    { id: storage.generateId(), personA: cha.id, personB: chau.id, loai: 'chaCon' },
    // Mẹ con (mẹ -> 3 con)
    { id: storage.generateId(), personA: me.id, personB: trang.id, loai: 'meCon' },
    { id: storage.generateId(), personA: me.id, personB: long.id, loai: 'meCon' },
    { id: storage.generateId(), personA: me.id, personB: chau.id, loai: 'meCon' },
    // Anh em
    { id: storage.generateId(), personA: trang.id, personB: long.id, loai: 'anhEm' },
    { id: storage.generateId(), personA: long.id, personB: chau.id, loai: 'anhEm' },
    // Con cháu
    { id: storage.generateId(), personA: trang.id, personB: minhAnh.id, loai: 'meCon' },
    { id: storage.generateId(), personA: long.id, personB: khoi.id, loai: 'chaCon' },
    { id: storage.generateId(), personA: chau.id, personB: phuc.id, loai: 'meCon' },
  ];

  return { persons, relationships };
}

// Batch dữ liệu test: nhánh mới đã duyệt + vài đề xuất chờ duyệt của thành viên
export function generateTestData(storage: StorageService) {
  const persons: Person[] = [
    // Đã duyệt — nhánh mới để test cây gia phả & trang chi tiết
    { id: storage.generateId(), ten: 'Phạm Văn Sơn', ngaySinh: '1990-01-12', gioiTinh: 'nam', doi: 3, queQuan: 'Bắc Ninh', noiOHienTai: 'Hà Nội', ngheNghiep: 'Kỹ sư cơ khí' },
    { id: storage.generateId(), ten: 'Phạm Thị Ngọc', ngaySinh: '1992-06-03', gioiTinh: 'nu', doi: 3, queQuan: 'Hà Nội', noiOHienTai: 'Hà Nội', ngheNghiep: 'Kế toán' },
    { id: storage.generateId(), ten: 'Phạm Minh Đức', ngaySinh: '2018-03-21', gioiTinh: 'nam', doi: 4, queQuan: 'Hà Nội', ngheNghiep: 'Học sinh' },
    // Chờ duyệt — đề xuất của thành viên, để test màn duyệt
    { id: storage.generateId(), ten: 'Trần Văn Binh', gioiTinh: 'nam', doi: 3, queQuan: 'Nam Định', noiOHienTai: 'Đà Lạt', ngheNghiep: 'Bộ đội', trangThai: 'choDuyet', addedBy: 'Nguyễn Văn A', addedAt: new Date(Date.now() - 2 * 864e5).toISOString() },
    { id: storage.generateId(), ten: 'Lê Thị Mai', gioiTinh: 'nu', doi: 3, queQuan: 'Hải Dương', noiOHienTai: 'Hội An', ngheNghiep: 'Hướng dẫn viên', trangThai: 'choDuyet', addedBy: 'Nguyễn Văn A', addedAt: new Date(Date.now() - 864e5).toISOString() },
    { id: storage.generateId(), ten: 'Nguyễn Gia Huy', gioiTinh: 'nam', doi: 4, queQuan: 'Hà Nội', noiOHienTai: 'Hà Nội', ngheNghiep: 'Học sinh', trangThai: 'choDuyet', addedBy: 'Trần Minh Anh', addedAt: new Date().toISOString() },
  ];

  const [son, ngoc, duc] = persons;

  const relationships: Relationship[] = [
    { id: storage.generateId(), personA: son.id, personB: ngoc.id, loai: 'voChong' },
    { id: storage.generateId(), personA: son.id, personB: duc.id, loai: 'chaCon' },
    { id: storage.generateId(), personA: ngoc.id, personB: duc.id, loai: 'meCon' },
  ];

  return { persons, relationships };
}
