#include <iostream>
#include <vector>
#include <emscripten/bind.h>

#include "PxPhysicsAPI.h"

using namespace physx;
using namespace emscripten;

// --- PhysX Globals ---
static PxDefaultAllocator gAllocator;
static PxDefaultErrorCallback gErrorCallback;
static PxFoundation* gFoundation = nullptr;
static PxPhysics* gPhysics = nullptr;
static PxDefaultCpuDispatcher* gDispatcher = nullptr;
static PxScene* gScene = nullptr;
static PxMaterial* gMaterial = nullptr;

struct RigidBodyData {
    PxRigidDynamic* actor;
    uint32_t id;
};

static std::vector<RigidBodyData> gRigidBodies;
static uint32_t gNextActorID = 1; // Start at 1, 0 can be ground or invalid

// --- Helper ---
PxTransform toPxTransform(val transform) {
    return PxTransform(
        PxVec3(
            transform["position"]["x"].as<float>(),
            transform["position"]["y"].as<float>(),
            transform["position"]["z"].as<float>()
        ),
        PxQuat(
            transform["quaternion"]["x"].as<float>(),
            transform["quaternion"]["y"].as<float>(),
            transform["quaternion"]["z"].as<float>(),
            transform["quaternion"]["w"].as<float>()
        )
    );
}

// --- API Functions ---
void initPhysX() {
    if (gFoundation) return; // Already initialized

    gFoundation = PxCreateFoundation(PX_FOUNDATION_VERSION, gAllocator, gErrorCallback);
    gPhysics = PxCreatePhysics(PX_PHYSICS_VERSION, *gFoundation, PxTolerancesScale(), true, nullptr);

    PxSceneDesc sceneDesc(gPhysics->getTolerancesScale());
    sceneDesc.gravity = PxVec3(0.0f, -9.81f, 0.0f);
    gDispatcher = PxDefaultCpuDispatcherCreate(2);
    sceneDesc.cpuDispatcher = gDispatcher;
    sceneDesc.filterShader = PxDefaultSimulationFilterShader;
    gScene = gPhysics->createScene(sceneDesc);

    gMaterial = gPhysics->createMaterial(0.5f, 0.5f, 0.6f);
}

void cleanupPhysX() {
    if (!gFoundation) return;

    for (auto const& body : gRigidBodies) {
        if (body.actor) {
            gScene->removeActor(*body.actor);
            body.actor->release();
        }
    }
    gRigidBodies.clear();
    gNextActorID = 1;
    
    PX_RELEASE(gScene);
    PX_RELEASE(gDispatcher);
    PX_RELEASE(gPhysics);
    PX_RELEASE(gFoundation);

    gFoundation = nullptr;
    gPhysics = nullptr;
    gScene = nullptr;
    gDispatcher = nullptr;
    gMaterial = nullptr;
}


uint32_t createRigidBody(val transform, val geometry, float mass) {
    if (!gScene) return 0;

    PxTransform pxTransform = toPxTransform(transform);
    PxBoxGeometry box(geometry["x"].as<float>(), geometry["y"].as<float>(), geometry["z"].as<float>());
    
    PxRigidActor* actor = nullptr;
    if (mass > 0) {
        actor = PxCreateDynamic(*gPhysics, pxTransform, box, *gMaterial, mass);
    } else {
        actor = PxCreateStatic(*gPhysics, pxTransform, box, *gMaterial);
    }
    
    gScene->addActor(*actor);
    
    uint32_t id = gNextActorID++;
    if (mass > 0) {
      gRigidBodies.push_back({static_cast<PxRigidDynamic*>(actor), id});
    }
    return id;
}

val getTransform(uint32_t id) {
    for (const auto& body : gRigidBodies) {
        if (body.id == id) {
            PxTransform t = body.actor->getGlobalPose();
            val transform = val::object();
            val pos = val::object();
            pos.set("x", t.p.x);
            pos.set("y", t.p.y);
            pos.set("z", t.p.z);
            val quat = val::object();
            quat.set("x", t.q.x);
            quat.set("y", t.q.y);
            quat.set("z", t.q.z);
            quat.set("w", t.q.w);
            transform.set("position", pos);
            transform.set("quaternion", quat);
            return transform;
        }
    }
    return val::null();
}

void stepSimulation(float dt) {
    if (!gScene) return;
    gScene->simulate(dt > 0.033f ? 0.033f : dt); // Clamp delta time to avoid instability
    gScene->fetchResults(true);
}

// Embind bindings
EMSCRIPTEN_BINDINGS(physx_module) {
    function("initPhysX", &initPhysX);
    function("cleanupPhysX", &cleanupPhysX);
    function("createRigidBody", &createRigidBody, allow_raw_pointers());
    function("getTransform", &getTransform);
    function("stepSimulation", &stepSimulation);
}
