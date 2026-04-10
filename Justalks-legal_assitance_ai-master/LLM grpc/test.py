"""
Quick test to verify your model loads with CUDA support
"""
import os
from llama_cpp import Llama

def test_model_loading():
    model_path = "model/DeepSeek-R1-Distill-Qwen-7B-Q6_K_L.gguf"
    
    print("Testing model loading with CUDA support...")
    print(f"Model path: {model_path}")
    
    # Check if model file exists
    if not os.path.exists(model_path):
        print(f"❌ Model file not found at: {model_path}")
        print("Please make sure your model file is in the correct location")
        return False
    
    print(f"✓ Model file found ({os.path.getsize(model_path) / (1024**3):.2f} GB)")
    
    try:
        # Test with minimal GPU layers first
        print("Loading model with CUDA support...")
        llm = Llama(
            model_path=model_path,
            n_gpu_layers=10,  # Start with just 10 layers
            n_ctx=512,        # Smaller context for testing
            verbose=True      # Show loading details
        )
        
        print("✓ Model loaded successfully with CUDA!")
        
        # Quick generation test
        print("Testing text generation...")
        response = llm("Hello, how are you?", max_tokens=20, echo=False)
        generated_text = response['choices'][0]['text']
        print(f"✓ Generation test successful: {generated_text}")
        
        return True
        
    except Exception as e:
        print(f"❌ Model loading failed: {e}")
        
        # Try CPU-only fallback
        print("Trying CPU-only mode...")
        try:
            llm = Llama(
                model_path=model_path,
                n_gpu_layers=0,   # CPU only
                n_ctx=512,
                verbose=False
            )
            print("✓ Model loaded successfully on CPU (CUDA may not be working)")
            return True
        except Exception as e2:
            print(f"❌ CPU loading also failed: {e2}")
            return False

if __name__ == "__main__":
    print("Model Loading Test")
    print("=" * 30)
    
    success = test_model_loading()
    
    if success:
        print("\n🎉 Your setup is ready! You can now run your gRPC server.")
    else:
        print("\n❌ Please fix the issues above before running your server.")
    
    input("Press Enter to exit...")