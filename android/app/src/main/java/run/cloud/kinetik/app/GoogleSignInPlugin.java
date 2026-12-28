package run.cloud.kinetik.app;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Shows Android's Google account picker and returns an ID token for Firebase Auth in the web app. */
@CapacitorPlugin(name = "GoogleSignIn")
public class GoogleSignInPlugin extends Plugin {

    private static final String CANCELLED = "auth/cancelled-by-user";
    private static final String FAILED = "auth/native-failed";

    @PluginMethod
    public void signIn(PluginCall call) {
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(
            getContext().getString(R.string.google_web_client_id)
        ).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();

        CredentialManager.create(getContext()).getCredentialAsync(
            getActivity(),
            request,
            null,
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    resolveWithToken(call, response.getCredential());
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    boolean cancelled = e instanceof GetCredentialCancellationException;
                    call.reject(cancelled ? "Sign-in cancelled" : "Google sign-in failed: " + e.getType(), cancelled ? CANCELLED : FAILED);
                }
            }
        );
    }

    private void resolveWithToken(PluginCall call, Credential credential) {
        if (
            !(credential instanceof CustomCredential) ||
            !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())
        ) {
            call.reject("Unexpected credential type", FAILED);
            return;
        }
        try {
            JSObject result = new JSObject();
            result.put("idToken", GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken());
            call.resolve(result);
        } catch (RuntimeException e) {
            call.reject("Could not read Google credential", FAILED);
        }
    }
}
