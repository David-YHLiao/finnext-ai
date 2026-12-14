/* 後端連線設定。url 與 key 都空白時，登入相關的功能不會啟動，也不會載入任何外部程式。
   url：Supabase 的 Project URL。
   key：publishable key（開頭是 sb_publishable_），這一把可以公開。開頭是 sb_secret_ 的不可以放在這裡。
   lib：登入用的官方程式庫，固定版本並附上檔案指紋，檔案內容不符時瀏覽器會拒絕執行。 */
window.FINNEXT_CONFIG = {
  url: 'https://loepukcpbdkifbhiumeh.supabase.co',
  key: 'sb_publishable_XPGZrPJlRTjaJt4Jn0zlsA_2kGTwKUf',
  lib: {
    src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
    integrity: 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV'
  }
};
