export interface Person {
  id: string;
  ten: string;
  ngaySinh?: string;
  ngayMat?: string;
  gioiTinh: 'nam' | 'nu';
  anh?: string;
  ghiChu?: string;
  doi: number;
  queQuan?: string;
  noiOHienTai?: string;
  ngheNghiep?: string;
  trangThai?: 'choDuyet' | 'daDuyet';
  addedBy?: string;
  addedAt?: string;
}
