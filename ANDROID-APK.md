# ساخت نسخه اندروید Overlap QC

این پروژه با Capacitor بسته‌بندی می‌شود؛ کد اصلی وب بدون بازنویسی در اپلیکیشن اندروید اجرا می‌شود.

## ساخت خودکار APK

1. به مخزن GitHub بروید و وارد بخش **Actions** شوید.
2. گردش‌کار **Build Overlap Android APK** را انتخاب کنید.
3. روی **Run workflow** بزنید.
4. پس از موفقیت اجرای Job، از پایین صفحه فایل `Overlap-QC-Android-APK` را در بخش Artifacts دریافت کنید.
5. فایل `app-debug.apk` را روی دستگاه اندرویدی نصب کنید.

همچنین با Push تغییرات مرتبط به شاخه `main`، ساخت APK به‌صورت خودکار اجرا می‌شود.

## ساخت محلی

پیش‌نیازها: Node.js 22، JDK 21، Android SDK و ابزارهای Android Build.

```bash
npm install
mkdir -p www
cp index.html manifest.webmanifest sw.js author.jpg favicon.png www/
cp -r assets css js worker www/
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

خروجی:

`android/app/build/outputs/apk/debug/app-debug.apk`

## نکات انتشار

این گردش‌کار APK نوع Debug تولید می‌کند که برای نصب و آزمایش مناسب است. برای انتشار عمومی در فروشگاه‌ها، باید نسخه Release با کلید امضای اختصاصی ساخته شود. کلید و رمزهای امضا را در GitHub Secrets نگهداری کنید و هرگز آن‌ها را در مخزن قرار ندهید.

## شناسه برنامه

- Application ID: `com.mosayeb.overlap`
- نام نمایشی: `Overlap QC`
- زبان رابط: فارسی
