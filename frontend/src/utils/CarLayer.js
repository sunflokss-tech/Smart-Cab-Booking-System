import L from 'leaflet'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// If your GLB model's "front" doesn't point the same way the bearing math expects,
// tweak this (in degrees) until the car points the right way while moving.
const MODEL_ROTATION_OFFSET_DEG = 0

// Cache the loaded GLTF so multiple markers (or remounts) don't re-download/re-parse the model
let modelPromise = null
const loadModel = () => {
    if (!modelPromise) {
        const loader = new GLTFLoader()
        modelPromise = loader.loadAsync('/models/car.glb?v=2')
    }
    return modelPromise
}

const CarLayer = L.Layer.extend({

    initialize(latlng, options) {
        this._latlng = L.latLng(latlng)
        L.setOptions(this, options)
        this._heading = this.options.heading || 0
        this._targetHeading = this._heading
    },

    onAdd(map) {
        this._map = map
        this._size = this.options.size || 70
        this._initRenderer()
        this._attachModel()

        map.getPanes().markerPane.appendChild(this._container)
        map.on('viewreset move zoom', this._reposition, this)
        this._reposition()
        this._animate()
        return this
    },

    onRemove(map) {
        cancelAnimationFrame(this._raf)
        map.off('viewreset move zoom', this._reposition, this)
        if (this._container.parentNode) {
            this._container.parentNode.removeChild(this._container)
        }
        this._renderer.dispose()
        return this
    },

    setLatLng(latlng) {
        this._latlng = L.latLng(latlng)
        if (this._map) this._reposition()
        return this
    },

    setHeading(heading) {
        if (typeof heading === 'number' && !Number.isNaN(heading)) {
            this._targetHeading = heading
        }
        return this
    },

    _initRenderer() {
        const size = this._size

        this._container = L.DomUtil.create('div', 'car-3d-marker')
        this._container.style.width = `${size}px`
        this._container.style.height = `${size}px`
        this._container.style.position = 'absolute'
        this._container.style.pointerEvents = 'none'
        this._container.style.transform = 'translate(-50%, -50%)'
        this._container.style.zIndex = 650 // above tile layer / polylines, similar to markerPane default

        const canvas = document.createElement('canvas')
        this._container.appendChild(canvas)

        this._renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
        this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        this._renderer.setSize(size, size)

        this._scene = new THREE.Scene()

        this._camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
        // Slightly elevated chase-cam angle, similar to how Uber renders its car
        this._camera.position.set(0, 4.2, 4.2)
        this._camera.lookAt(0, 0, 0)

        this._scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 1.3))
        const sun = new THREE.DirectionalLight(0xffffff, 1.1)
        sun.position.set(3, 6, 2)
        this._scene.add(sun)

        // Soft blob shadow under the car so it doesn't look like it's floating
        const shadowGeo = new THREE.CircleGeometry(1.3, 32)
        const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
        const shadow = new THREE.Mesh(shadowGeo, shadowMat)
        shadow.rotation.x = -Math.PI / 2
        shadow.position.y = -0.01
        this._scene.add(shadow)

        this._carGroup = new THREE.Group()
        this._scene.add(this._carGroup)
    },

    _attachModel() {
        loadModel().then((gltf) => {
            const model = gltf.scene.clone(true)

            // Normalize scale/position so any model roughly fills the same footprint
            const box = new THREE.Box3().setFromObject(model)
            const size = new THREE.Vector3()
            box.getSize(size)
            const maxDim = Math.max(size.x, size.y, size.z) || 1
            const scale = 2.1 / maxDim
            model.scale.setScalar(scale)

            const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale)
            model.position.set(-center.x, -box.min.y * scale, -center.z)

            this._carGroup.add(model)
        }).catch((err) => {
            console.error('Failed to load car model:', err)
        })
    },

    _reposition() {
        if (!this._map) return
        const point = this._map.latLngToLayerPoint(this._latlng)
        L.DomUtil.setPosition(this._container, point)
    },

    _animate() {
        this._raf = requestAnimationFrame(() => this._animate())

        // Smoothly rotate towards the target heading instead of snapping (looks much better on live GPS jitter)
        let diff = this._targetHeading - this._heading
        diff = ((diff + 540) % 360) - 180 // shortest angular distance, range -180..180
        this._heading += diff * 0.12

        this._carGroup.rotation.y = THREE.MathUtils.degToRad(this._heading + MODEL_ROTATION_OFFSET_DEG)

        this._renderer.render(this._scene, this._camera)
    },

})

export default function carLayer(latlng, options) {
    return new CarLayer(latlng, options)
}