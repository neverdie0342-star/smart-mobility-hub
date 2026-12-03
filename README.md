# Smart E-Mobility Hub

Ứng dụng demo quản lý mạng lưới Hub xe điện, gồm giao diện Sinh viên và Operator/Admin.

## Chạy trên máy của bạn

### Yêu cầu

- Node.js phiên bản LTS còn được hỗ trợ.
- npm (được cài cùng Node.js).

### Cài đặt và khởi động

Mở Terminal trong thư mục dự án rồi chạy:

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra trong Terminal, thường là `http://localhost:5173`.

Các lệnh hữu ích:

```bash
npm run build    # tạo bản chạy để triển khai trong thư mục dist/
npm run preview  # xem thử bản build trên máy
npm run lint     # kiểm tra lint
```

## Cho bạn bè mở qua cùng mạng Wi-Fi

1. Máy chạy ứng dụng và các máy của bạn bè cần ở cùng mạng Wi-Fi/LAN.
2. Trên máy chạy ứng dụng, khởi động Vite để nhận kết nối mạng:

   ```bash
   npm run dev -- --host 0.0.0.0
   ```

3. Chạy `ipconfig` trong PowerShell/CMD và tìm địa chỉ IPv4 của kết nối Wi-Fi.
4. Trên máy khác, mở `http://<IPv4-của-máy-chạy>:5173`, ví dụ `http://192.168.1.25:5173`.
5. Nếu Windows Firewall hỏi, cho phép kết nối trên mạng Private. Giữ Terminal và ứng dụng đang chạy khi mọi người sử dụng.

Có thể mở thẳng từng giao diện bằng query:

- Sinh viên: `http://<IPv4-của-máy-chạy>:5173/?mode=student`
- Admin/Operator: `http://<IPv4-của-máy-chạy>:5173/?mode=admin`

Không chia sẻ địa chỉ `localhost` cho máy khác; địa chỉ đó chỉ trỏ về chính máy đang mở trình duyệt.

## Đưa lên Internet để chia sẻ bằng đường link

Đây là ứng dụng frontend tĩnh, có thể triển khai lên Netlify, Vercel hoặc dịch vụ static hosting tương tự:

1. Kết nối repository dự án với dịch vụ hosting.
2. Đặt lệnh build là `npm run build`.
3. Đặt thư mục publish/output là `dist`.
4. Sau khi deploy, chia sẻ URL mà dịch vụ cấp.

Hoặc chạy `npm run build` rồi triển khai nội dung trong `dist/` lên một static host.

## Lưu ý về dữ liệu

Đây là bản demo frontend, chưa có backend hoặc cơ sở dữ liệu dùng chung. Trạng thái vận hành và lịch sử được lưu trong `localStorage` của từng trình duyệt. Vì vậy, người mở link trên các thiết bị khác nhau sẽ có dữ liệu riêng; LAN hoặc deploy web không tự đồng bộ dữ liệu giữa mọi người. Không dùng bản demo này để lưu dữ liệu vận hành thật.
