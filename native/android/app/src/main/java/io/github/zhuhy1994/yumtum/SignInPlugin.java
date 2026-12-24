package io.github.zhuhy1994.yumtum;

import android.os.CancellationSignal;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Android's own Google sign-in (Credential Manager): the phone shows its accounts, and the page gets a token to give to Firebase.
 * Google doesn't allow its sign-in page inside an app. The same calls as on iOS (SignInPlugin.swift); native/shell.js uses them.
 */
@CapacitorPlugin(name = "SignIn")
public class SignInPlugin extends Plugin {

    @PluginMethod
    public void google(PluginCall call) {
        String web = call.getString("webClientId", ""); // the token is made out to the website's client, which Firebase knows
        if (web.isEmpty()) {
            call.reject("sign-in isn't set up", "not-set-up");
            return;
        }
        GetCredentialRequest ask = new GetCredentialRequest.Builder().addCredentialOption(new GetSignInWithGoogleOption.Builder(web).build()).build();
        CredentialManager.create(getContext()).getCredentialAsync(getActivity(), ask, new CancellationSignal(), getContext().getMainExecutor(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse answer) {
                    Credential c = answer.getCredential();
                    if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        call.resolve(new JSObject().put("idToken", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()));
                    } else {
                        call.reject("an answer of another kind: " + c.getType(), "unexpected");
                    }
                }

                @Override
                public void onError(GetCredentialException e) {
                    String code = e instanceof GetCredentialCancellationException ? "cancelled" : e instanceof NoCredentialException ? "no-account" : "failed";
                    call.reject(String.valueOf(e.getMessage()), code, e);
                }
            });
    }

    /** After signing out, so the next sign-in asks which account again. */
    @PluginMethod
    public void forget(PluginCall call) {
        CredentialManager.create(getContext()).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), getContext().getMainExecutor(),
            new CredentialManagerCallback<Void, ClearCredentialException>() {
                @Override
                public void onResult(Void done) {
                    call.resolve();
                }

                @Override
                public void onError(ClearCredentialException e) {
                    call.resolve(); // nothing to forget
                }
            });
    }
}
