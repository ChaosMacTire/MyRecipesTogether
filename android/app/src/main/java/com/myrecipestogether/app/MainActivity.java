package com.myrecipestogether.app;

import android.os.Bundle;
import android.view.KeyEvent;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  private long lastBackPressTime = 0;
  private static final long DOUBLE_BACK_INTERVAL = 2000;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
  }

  @Override
  public boolean dispatchKeyEvent(KeyEvent event) {
    if (event.getKeyCode() == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_DOWN) {
      long currentTime = System.currentTimeMillis();
      if (currentTime - lastBackPressTime < DOUBLE_BACK_INTERVAL) {
        finishAffinity();
        return true;
      } else {
        lastBackPressTime = currentTime;
        Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show();
        return true;
      }
    }
    return super.dispatchKeyEvent(event);
  }
}