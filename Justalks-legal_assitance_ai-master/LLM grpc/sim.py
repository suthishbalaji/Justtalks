import grpc
import time
import asyncio
import random
from concurrent import futures
import logging
import uuid
import os
import subprocess
import json
import traceback
from typing import AsyncGenerator

import chat_pb2
import chat_pb2_grpc

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def check_gpu() -> bool:
    """Check if NVIDIA GPU is available"""
    try:
        gpu_info = subprocess.check_output("nvidia-smi", shell=True).decode('utf-8')
        logger.info(f"GPU detected: \n{gpu_info.split('|')[0]}")
        return True
    except:
        logger.warning("No NVIDIA GPU detected or nvidia-smi not available")
        return False

def check_openblas() -> bool:
    """Check if OpenBLAS is available"""
    try:
        import numpy as np
        blas_info = str(np.__config__.show()).lower() if hasattr(np.__config__, 'show') else str(np.show_config()).lower()
        if 'openblas' in blas_info:
            logger.info("OpenBLAS detected and available")
            return True
        elif 'blas' in blas_info or 'lapack' in blas_info:
            logger.info("Optimized BLAS library detected")
            return True
        else:
            logger.info("No specific BLAS library detected")
            return False
    except Exception as e:
        logger.warning(f"Could not check BLAS availability: {e}")
        return True

# Check system capabilities
gpu_available = check_gpu()
openblas_available = check_openblas()

def configure_environment():
    """Configure environment variables for optimal performance"""
    if gpu_available:
        os.environ['LLAMA_CPP_FORCE_CUDA'] = '1'
        os.environ['CUDA_VISIBLE_DEVICES'] = '0'
        os.environ['LLAMA_CPP_HALF_PRECISION'] = '1'
        logger.info("CUDA environment variables set")
    
    if openblas_available:
        os.environ['OPENBLAS_NUM_THREADS'] = '8'
        os.environ['BLAS_NUM_THREADS'] = '8'
        os.environ['OMP_NUM_THREADS'] = '8'
        os.environ['MKL_NUM_THREADS'] = '8'
        os.environ['OPENBLAS_MAIN_FREE'] = '1'
        os.environ['GOTOBLAS_NUM_THREADS'] = '8'
        logger.info("OpenBLAS environment variables set")
    
    os.environ['TOKENIZERS_PARALLELISM'] = 'false'
    logger.info("Environment configuration completed")

configure_environment()

class ChatServicer(chat_pb2_grpc.ChatServiceServicer):
    def __init__(self):
        self.active_sessions = {}
    
    async def StreamChat(self, request, context):
        """
        Server streaming RPC - streams LLM response chunks
        """
        logger.info(f"Received streaming request from user {request.user_id}, session {request.session_id}")
        logger.info(f"Message: {request.message[:200]}...")  # Log first 200 chars
        
        response_id = str(uuid.uuid4())
        
        try:
            async for response_chunk in self.mock_llm_stream(request.message, response_id):
                yield response_chunk
            
            logger.info(f"Streaming completed for request")
                    
        except Exception as e:
            logger.error(f"Error in streaming response: {e}")
            logger.error(traceback.format_exc())
            
            error_response = chat_pb2.ChatResponse(
                message=f"Sorry, I encountered an error: {str(e)}",
                is_final=True,
                timestamp=int(time.time() * 1000),
                response_id=response_id
            )
            yield error_response
    
    async def mock_llm_stream(self, prompt: str, response_id: str) -> AsyncGenerator[chat_pb2.ChatResponse, None]:
        """Mock LLM response generator for testing without the actual model"""
        try:
            # Simulate initial processing time
            await asyncio.sleep(0.5)
            
            # Create different response patterns based on prompt content
            if "hello" in prompt.lower() or "hi" in prompt.lower():
                chunks = [
                    "Hello there! ",
                    "I'm a mock AI assistant. ",
                    "How can I help you today?",
                    "\n\nThis is a simulated response since ",
                    "the actual LLM isn't configured yet."
                ]
            elif "?" in prompt:
                chunks = [
                    "That's an interesting question about ",
                    f"{prompt[:30]}..." if len(prompt) > 30 else prompt,
                    "\n\nIn my simulated knowledge:",
                    "\n1. First point to consider",
                    "\n2. Second important aspect",
                    "\n3. Potential conclusion",
                    "\n\nWould you like more details?"
                ]
            else:
                chunks = [
                    "I understand you're mentioning ",
                    f"{prompt[:40]}..." if len(prompt) > 40 else prompt,
                    "\n\nThis is a complex topic with ",
                    "several dimensions to explore:",
                    "\n- Historical context",
                    "\n- Current applications",
                    "\n- Future implications",
                    "\n\nThis mock response shows ",
                    "the streaming capability."
                ]
            
            # Add some filler chunks to simulate longer responses
            filler_chunks = [
                "\nLet me think...",
                "\nAnalyzing the possibilities...",
                "\nConsidering different perspectives...",
                "\nOne moment please..."
            ]
            
            # Insert filler at random positions
            for i in range(random.randint(1, 3)):
                pos = random.randint(1, len(chunks)-1)
                chunks.insert(pos, random.choice(filler_chunks))
            
            # Stream the response chunks with variable delays
            for i, chunk in enumerate(chunks):
                is_final = (i == len(chunks) - 1)
                
                yield chat_pb2.ChatResponse(
                    message=chunk,
                    is_final=is_final,
                    timestamp=int(time.time() * 1000),
                    response_id=response_id
                )
                
                # Variable delay between chunks (0.1-0.5s)
                await asyncio.sleep(0.1 + random.random() * 0.4)
                
                # Simulate occasional longer pauses
                if random.random() < 0.2:
                    await asyncio.sleep(0.8)
            
            logger.info(f"Mock streaming completed for request")
            
        except Exception as e:
            logger.error(f"Error in mock_llm_stream: {e}")
            logger.error(traceback.format_exc())
            
            yield chat_pb2.ChatResponse(
                message=f"Mock Error: {str(e)}",
                is_final=True,
                timestamp=int(time.time() * 1000),
                response_id=response_id
            )

async def serve():
    """Start the gRPC server"""
    server = grpc.aio.server(futures.ThreadPoolExecutor(max_workers=10))
    
    # Add servicer
    chat_pb2_grpc.add_ChatServiceServicer_to_server(ChatServicer(), server)
    
    # Configure listening port
    listen_addr = '[::]:50051'
    server.add_insecure_port(listen_addr)
    
    # Startup message with configuration
    logger.info(f"Starting gRPC server on {listen_addr}")
    logger.info("Configuration summary:")
    logger.info(f"  - GPU Available: {gpu_available}")
    logger.info(f"  - OpenBLAS Available: {openblas_available}")
    logger.info("  - Using MOCK LLM responses")
    
    # Start server
    await server.start()
    
    try:
        await server.wait_for_termination()
    except KeyboardInterrupt:
        logger.info("Shutting down gRPC server...")
        await server.stop(5)

if __name__ == '__main__':
    asyncio.run(serve())