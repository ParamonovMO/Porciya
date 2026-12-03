package ru.porciya.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import org.tensorflow.lite.Interpreter;
import org.json.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private WebView ui;
    private Interpreter model;
    private final ExecutorService queue = Executors.newSingleThreadExecutor();
    public void onCreate(Bundle state) {
        super.onCreate(state);
        ui = new WebView(this);
        ui.setBackgroundColor(0xfffaf8f1);
        ui.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});
        ui.getSettings().setJavaScriptEnabled(true);
        ui.getSettings().setDomStorageEnabled(true);
        ui.getSettings().setBlockNetworkLoads(true);
        ui.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}});
        ui.addJavascriptInterface(new Camera(), "Device");
        setContentView(ui);
        ui.loadUrl("file:///android_asset/index.html");
    }
    public class Camera {
        @JavascriptInterface public void capture() {
            runOnUiThread(()->{
                try {startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE), 1);}
                catch(ActivityNotFoundException e){result("Камера недоступна. Выберите блюдо вручную.",new JSONArray());}
            });
        }
    }
    private void result(String status, JSONArray values){
        runOnUiThread(()->{if(!isDestroyed())ui.evaluateJavascript("recognized("+JSONObject.quote(status)+","+values+")",null);});
    }
    protected void onActivityResult(int request,int code,Intent data){
        super.onActivityResult(request,code,data);
        if(request!=1)return;
        Object photo=data==null||data.getExtras()==null?null:data.getExtras().get("data");
        if(code!=RESULT_OK || !(photo instanceof Bitmap)){result("Снимок не получен.",new JSONArray());return;}
        queue.execute(()->{
            try{classify((Bitmap)photo);}
            catch(Exception|LinkageError e){result("Не удалось распознать снимок. Выберите блюдо вручную.",new JSONArray());}
        });
    }
    private void classify(Bitmap picture)throws Exception{
        if(model==null){
            try(InputStream in=getAssets().open("food.tflite");ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] chunk=new byte[32768]; int n;
                while((n=in.read(chunk))!=-1)out.write(chunk,0,n);
                ByteBuffer buffer=ByteBuffer.allocateDirect(out.size()).order(ByteOrder.nativeOrder());
                buffer.put(out.toByteArray()).rewind();
                model=new Interpreter(buffer,new Interpreter.Options().setNumThreads(2));
            }
        }
        int[] shape=model.getInputTensor(0).shape();
        Bitmap crop=android.media.ThumbnailUtils.extractThumbnail(picture,shape[2],shape[1]);
        int[] pixels=new int[shape[1]*shape[2]];
        crop.getPixels(pixels,0,shape[2],0,0,shape[2],shape[1]);
        ByteBuffer input=ByteBuffer.allocateDirect(pixels.length*3).order(ByteOrder.nativeOrder());
        for(int p:pixels){input.put((byte)(p>>16));input.put((byte)(p>>8));input.put((byte)p);}
        input.rewind();
        byte[][] scores=new byte[1][model.getOutputTensor(0).shape()[1]];
        model.run(input,scores);
        List<Integer> ids=new ArrayList<>();
        for(int i=1;i<scores[0].length;i++)ids.add(i);
        ids.sort((a,b)->Integer.compare(scores[0][b]&255,scores[0][a]&255));
        JSONArray values=new JSONArray();
        for(int i=0;i<3;i++)values.put(ids.get(i));
        result((scores[0][ids.get(0)]&255)<35?"Не уверен. Проверьте варианты или выберите блюдо вручную.":"Проверьте блюдо и укажите вес порции.",values);
    }
    public void onBackPressed(){ui.evaluateJavascript("closeEditor()",value->{if(!"true".equals(value))super.onBackPressed();});}
    protected void onDestroy(){queue.execute(()->{if(model!=null)model.close();});queue.shutdown();super.onDestroy();}
}
